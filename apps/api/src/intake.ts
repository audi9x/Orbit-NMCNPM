import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import {
  withOutline,
  designOf,
  getSlideDesign,
  type IntakeTarget,
  type IntakePreview,
  type OutlineEdit,
  type DocumentContent,
} from '@classroom/slides'
import { Identity } from './identity'
import { Database } from './database'
import { Authoring, content, copyForEditing, current, saveWorkingContent, writeSlides } from './authoring'
import { access, hash, uuid, slideId } from './config'
import {
  aiInput,
  generateSlideAssist,
  generateSlides,
  slideAiInput,
  type SlideAiResult,
} from './gemini'
import { convertPptx, type Converted } from './pptx'

function targetOf(v: any): IntakeTarget | null {
  if (v == null) return null
  if (
    typeof v.deck !== 'string' ||
    !v.deck ||
    v.deck.length > 100 ||
    typeof v.rid !== 'string' ||
    !v.rid ||
    v.rid.length > 100 ||
    !Number.isSafeInteger(v.editVersion) ||
    v.editVersion < 0
  )
    throw new BadRequestException('INTAKE_TARGET')
  return { deck: v.deck, rid: v.rid, editVersion: v.editVersion }
}

type ValidatedOutlineEdit = OutlineEdit & { notes?: string }
function validatedOutline(input: unknown, preview: IntakePreview): ValidatedOutlineEdit[] | undefined {
  if (input === undefined) return
  if (preview.source !== 'ai' || !Array.isArray(input) || input.length !== preview.slides.length)
    throw new BadRequestException('AI_INPUT')
  return input.map((v) => {
    if (
      typeof v?.title !== 'string' ||
      !v.title.trim() ||
      v.title.length > 75 ||
      typeof v?.body !== 'string' ||
      !v.body.trim() ||
      v.body.length > 1200 ||
      v.body.split('\n').length > 14 ||
      (v.notes !== undefined && (typeof v.notes !== 'string' || v.notes.length > 3000)) ||
      /[\u0000]/.test(v.title + v.body + (v.notes ?? ''))
    )
      throw new BadRequestException('AI_INPUT')
    return {
      title: v.title,
      body: v.body,
      ...(v.notes !== undefined ? { notes: v.notes.normalize('NFC').trim() } : {}),
    }
  })
}

@Injectable()
export class IntakeService implements OnModuleInit, OnModuleDestroy {
  private readonly rates = new Map<string, number[]>()
  private readonly active = new Set<string>()
  private readonly slideAiCache = new Map<
    string,
    { signature: string; result: SlideAiResult; expiresAt: number }
  >()
  private timer?: NodeJS.Timeout
  constructor(
    private db: Database,
    private identity: Identity,
    private decks: Authoring
  ) {}
  onModuleInit() {
    this.timer = setInterval(
      () =>
        void this.cleanup().catch((err) => {
          console.error('[intake.cleanup]', err instanceof Error ? err.message : 'cleanup_failed')
        }),
      60000
    )
    this.timer.unref()
    void this.cleanup().catch(() => {})
  }
  onModuleDestroy() {
    clearInterval(this.timer)
  }
  private async cleanup() {
    await this.db.pool.query(
      'DELETE FROM content_intakes WHERE result_id IS NULL AND expires_at<=now()'
    )
    await this.db.pool.query(
      "DELETE FROM ai_generation_requests WHERE preview_id IS NULL AND leased_until<now()-interval '1 day'"
    )
    const now = Date.now()
    const cutoff = now - 60000
    for (const [k, v] of this.rates) if (v.at(-1)! < cutoff) this.rates.delete(k)
    for (const [k, v] of this.slideAiCache) if (v.expiresAt <= now) this.slideAiCache.delete(k)
  }
  private async checkTarget(c: PoolClient, req: IncomingMessage, t: IntakeTarget, lock: boolean) {
    await this.decks.owned(c, req, t.deck, lock)
    const r = await current(c, t.deck)
    if (r.rid !== t.rid || r.editVersion !== t.editVersion)
      throw new ConflictException('STALE_REVISION')
    if (lock) await c.query('SELECT rid FROM deck_revisions WHERE rid=$1 FOR UPDATE', [t.rid])
    return r
  }
  async preview(
    req: IncomingMessage,
    kind: 'ai' | 'pptx',
    dest: unknown,
    processInput: () => Promise<Converted>,
    signal: AbortSignal,
    operation?: { id: string; signature: string; sourceSlide?: string }
  ) {
    access(req, 'teacher', true)
    const t = targetOf(dest)
    const owner = await this.db.transaction(async (c) => {
      const who = await this.identity.teacher(req, c)
      if (t) await this.checkTarget(c, req, t, false)
      const n = (
        await c.query(
          'SELECT count(*)::int n FROM content_intakes WHERE owner_id=$1 AND result_id IS NULL AND expires_at>now()',
          [who]
        )
      ).rows[0].n
      if (n >= 12)
        throw new HttpException(
          { message: 'INTAKE_CAPACITY', code: 'INTAKE_CAPACITY', retryAfterSeconds: 60 },
          429
        )
      return who
    }, true)
    const lease = randomUUID()
    if (operation) {
      const previous = await this.db.transaction(async (c) => {
        const claimed = await c.query(
          `INSERT INTO ai_generation_requests(owner_id,request_id,signature,lease,leased_until)
          VALUES($1,$2,$3,$4,now()+interval '60 seconds') ON CONFLICT(owner_id,request_id) DO UPDATE
          SET lease=excluded.lease,leased_until=excluded.leased_until WHERE ai_generation_requests.preview_id IS NULL
          AND ai_generation_requests.leased_until<now() AND ai_generation_requests.signature=excluded.signature RETURNING lease`,
          [owner, operation.id, operation.signature, lease]
        )
        if (claimed.rowCount) return null
        const old = (
          await c.query(
            'SELECT r.signature,r.preview_id,i.draft,i.expires_at, i.expires_at<=now() expired FROM ai_generation_requests r LEFT JOIN content_intakes i ON i.id=r.preview_id WHERE r.owner_id=$1 AND r.request_id=$2',
            [owner, operation.id]
          )
        ).rows[0]
        if (old?.signature !== operation.signature)
          throw new ConflictException('INTAKE_ALREADY_CONFIRMED')
        if (!old.preview_id) throw new ConflictException('AI_PROCESSING')
        if (old.expired || !old.draft) throw new GoneException('INTAKE_EXPIRED')
        return { ...old.draft, expires: old.expires_at }
      })
      if (previous) return previous
    }
    const k = kind + ':' + owner,
      now = Date.now(),
      recent = (this.rates.get(k) || []).filter((t) => t > now - 60000)
    let running = false
    try {
      if (this.active.has(k) || this.active.size >= 4 || recent.length >= (kind === 'ai' ? 20 : 10))
        throw new HttpException(
          { message: 'INTAKE_RATE', code: 'INTAKE_RATE', retryAfterSeconds: 60 },
          429
        )
      this.active.add(k)
      running = true
      this.rates.set(k, [...recent, now])
      const data = await processInput()
      if (signal.aborted) throw new BadRequestException('INTAKE_CANCELLED')
      const design = getSlideDesign(designOf(data.slides[0]))
      const d = content({ title: data.title, theme: design?.theme ?? 'waves', subject: null, slides: data.slides })
      if (Buffer.byteLength(JSON.stringify(d)) > 1850000)
        throw new BadRequestException('INTAKE_SIZE')
      const id = randomUUID()
      return await this.db.transaction(async (c) => {
        if (t) await this.checkTarget(c, req, t, false)
        const out = {
          id,
          source: kind,
          title: d.title,
          slides: d.slides,
          warnings: data.warnings,
          sourceSlide: operation?.sourceSlide,
        }
        const saved = await c.query(
          'INSERT INTO content_intakes(id,owner_id,source,target_id,target_rid,target_version,draft) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING expires_at',
          [id, owner, kind, t?.deck, t?.rid, t?.editVersion, out]
        )
        if (
          operation &&
          !(
            await c.query(
              'UPDATE ai_generation_requests SET preview_id=$1 WHERE owner_id=$2 AND request_id=$3 AND lease=$4',
              [id, owner, operation.id, lease]
            )
          ).rowCount
        )
          throw new ConflictException('AI_PROCESSING')
        for (const m of data.media)
          await c.query('INSERT INTO content_intake_media VALUES($1,$2,$3,$4)', [
            id,
            m.asset,
            m.mime,
            m.bytes,
          ])
        return { ...out, expires: saved.rows[0].expires_at }
      })
    } catch (e) {
      if (operation)
        await this.db.pool.query(
          'DELETE FROM ai_generation_requests WHERE owner_id=$1 AND request_id=$2 AND lease=$3 AND preview_id IS NULL',
          [owner, operation.id, lease]
        )
      throw e
    } finally {
      if (running) this.active.delete(k)
    }
  }
  ai(req: IncomingMessage, v: any, signal: AbortSignal) {
    access(req, 'teacher', true)
    const input = aiInput(v),
      target = targetOf(v.target)
    const sourceSlide = v.sourceSlide === undefined ? undefined : slideId(v.sourceSlide)
    if (sourceSlide && (!target || input.mode === 'topic'))
      throw new BadRequestException('INTAKE_TARGET')
    return this.preview(req, 'ai', target, () => generateSlides(input, signal), signal, {
      id: v.requestId === undefined ? randomUUID() : uuid(v.requestId),
      signature: hash(JSON.stringify([target, input, sourceSlide])),
      sourceSlide,
    })
  }
  async slideAi(req: IncomingMessage, v: any, signal: AbortSignal): Promise<SlideAiResult> {
    access(req, 'teacher', true)
    if (
      !v ||
      typeof v !== 'object' ||
      typeof v.deck !== 'string' ||
      !v.deck ||
      v.deck.length > 100 ||
      typeof v.rid !== 'string' ||
      !v.rid ||
      v.rid.length > 100
    ) {
      throw new BadRequestException('INTAKE_TARGET')
    }
    const targetSlideId = slideId(v.slideId)
    const input = slideAiInput(v)
    const requestId = v.requestId === undefined ? randomUUID() : uuid(v.requestId)
    const signature = hash(JSON.stringify([v.deck, v.rid, targetSlideId, input]))

    const owner = await this.db.transaction(async (c) => {
      const who = await this.identity.teacher(req, c)
      const owned = await c.query(
        'SELECT 1 FROM presentations p JOIN deck_revisions r USING(presentation_id) WHERE p.presentation_id=$1 AND p.owner_id=$2 AND r.rid=$3',
        [v.deck, who, v.rid]
      )
      if (!owned.rowCount) throw new NotFoundException()
      return who
    }, true)

    const cacheKey = owner + ':' + requestId
    const lease = randomUUID()
    const claimed = await this.db.transaction(async (c) => {
      const res = await c.query(
        `INSERT INTO ai_generation_requests(owner_id,request_id,signature,lease,leased_until)
         VALUES($1,$2,$3,$4,now()+interval '60 seconds') ON CONFLICT(owner_id,request_id) DO UPDATE
         SET lease=excluded.lease,leased_until=excluded.leased_until WHERE ai_generation_requests.preview_id IS NULL
         AND ai_generation_requests.leased_until<now() AND ai_generation_requests.signature=excluded.signature RETURNING lease`,
        [owner, requestId, signature, lease]
      )
      if (res.rowCount) return true
      const old = (
        await c.query(
          'SELECT signature FROM ai_generation_requests WHERE owner_id=$1 AND request_id=$2',
          [owner, requestId]
        )
      ).rows[0]
      if (old?.signature !== signature) throw new ConflictException('IDEMPOTENCY_CONFLICT')
      return false
    })
    if (!claimed) {
      const cached = this.slideAiCache.get(cacheKey)
      if (cached && cached.signature === signature && cached.expiresAt > Date.now()) {
        return cached.result
      }
      throw new ConflictException('AI_PROCESSING')
    }

    const k = 'ai:' + owner
    const now = Date.now()
    const recent = (this.rates.get(k) || []).filter((t) => t > now - 60000)
    let running = false
    try {
      if (this.active.has(k) || this.active.size >= 4 || recent.length >= 20) {
        throw new HttpException(
          { message: 'INTAKE_RATE', code: 'INTAKE_RATE', retryAfterSeconds: 60 },
          429
        )
      }
      this.active.add(k)
      running = true
      this.rates.set(k, [...recent, now])
      const result = await generateSlideAssist(input, signal)
      if (signal.aborted) throw new BadRequestException('INTAKE_CANCELLED')
      if (this.slideAiCache.size >= 2000) {
        const oldest = this.slideAiCache.keys().next().value
        if (oldest !== undefined) this.slideAiCache.delete(oldest)
      }
      this.slideAiCache.set(cacheKey, {
        signature,
        result,
        expiresAt: Date.now() + 30 * 60_000,
      })
      await this.db.pool.query(
        "UPDATE ai_generation_requests SET leased_until=now()+interval '30 minutes' WHERE owner_id=$1 AND request_id=$2 AND lease=$3",
        [owner, requestId, lease]
      )
      return result
    } catch (e) {
      await this.db.pool.query(
        'DELETE FROM ai_generation_requests WHERE owner_id=$1 AND request_id=$2 AND lease=$3 AND preview_id IS NULL',
        [owner, requestId, lease]
      )
      throw e
    } finally {
      if (running) this.active.delete(k)
    }
  }
  pptx(req: IncomingMessage, q: any, signal: AbortSignal) {
    const target =
      q.deck === undefined && q.rid === undefined && q.editVersion === undefined
        ? null
        : { deck: q.deck, rid: q.rid, editVersion: Number(q.editVersion) }
    return this.preview(
      req,
      'pptx',
      target,
      async () => {
        if (
          ![
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
            'application/octet-stream',
          ].includes(req.headers['content-type'] || '') ||
          typeof q.name !== 'string'
        )
          throw new BadRequestException('PPTX_INVALID')
        const max = 20 * 1024 * 1024
        if (Number(req.headers['content-length']) > max) throw new HttpException('PPTX_LIMIT', 413)
        const pieces: Buffer[] = []
        let bytes = 0
        for await (const part of req) {
          bytes += part.length
          if (bytes > max) throw new HttpException('PPTX_LIMIT', 413)
          pieces.push(part)
        }
        return convertPptx(Buffer.concat(pieces), q.name, signal)
      },
      signal
    )
  }
  async media(req: IncomingMessage, id: string, asset: string) {
    return this.db.transaction(async (c) => {
      const owner = await this.identity.teacher(req, c)
      const m = await c.query(
        'SELECT m.mime,m.bytes FROM content_intake_media m JOIN content_intakes i ON i.id=m.intake WHERE i.owner_id=$1 AND i.id=$2 AND m.asset_id=$3 AND i.expires_at>now() AND i.result_id IS NULL',
        [owner, uuid(id), uuid(asset)]
      )
      if (!m.rowCount) throw new NotFoundException()
      return m.rows[0]
    }, true)
  }
  async cancel(req: IncomingMessage, id: string) {
    access(req, 'teacher', true)
    return this.db.transaction(async (c) => {
      const owner = await this.identity.teacher(req, c)
      await c.query(
        'DELETE FROM content_intakes WHERE id=$1 AND owner_id=$2 AND result_id IS NULL',
        [uuid(id), owner]
      )
      return { ok: true }
    })
  }
  async confirm(req: IncomingMessage, id: string, body: any) {
    access(req, 'teacher', true)
    if (
      !body ||
      body.reviewed !== true ||
      Object.keys(body).some((k) => !['reviewed', 'document', 'outline'].includes(k))
    )
      throw new BadRequestException('INTAKE_REVIEW')
    return this.db.transaction(async (c) => {
      const owner = await this.identity.teacher(req, c)
      const row = (
        await c.query(
          'SELECT *,expires_at<=now() expired FROM content_intakes WHERE owner_id=$1 AND id=$2 FOR UPDATE',
          [owner, uuid(id)]
        )
      ).rows[0]
      if (!row) throw new NotFoundException('INTAKE_MISSING')
      const signature = hash(JSON.stringify([body.document ?? null, body.outline ?? null]))
      if (row.result_id) {
        if (signature !== row.confirmation) throw new ConflictException('INTAKE_ALREADY_CONFIRMED')
        return { deck: row.result_id, rid: row.result_rid }
      }
      if (row.expired) throw new GoneException('INTAKE_EXPIRED')
      const preview = row.draft as IntakePreview,
        edits = validatedOutline(body.outline, preview)
      const added = edits
        ? withOutline(preview.slides, edits).map((slide, i) =>
            edits[i].notes !== undefined ? { ...slide, notes: edits[i].notes! } : slide
          )
        : preview.slides
      const deck = row.target_id || randomUUID()
      let rid = row.target_rid || randomUUID()
      let original: DocumentContent | undefined,
        offset = 0
      if (row.target_id) {
        const target = await this.checkTarget(c, req, { deck, rid, editVersion: row.target_version }, true)
        if (target.status === 'Sealed') rid = await copyForEditing(c, deck, target)
        if (body.document !== undefined) original = content(body.document)
        offset = original
          ? original.slides.length
          : (await c.query('SELECT count(*)::int n FROM slides WHERE rid=$1', [rid])).rows[0].n
      } else {
        if (body.document !== undefined) throw new BadRequestException('INTAKE_TARGET')
        const design = getSlideDesign(designOf(added[0]))
        const theme = preview.source === 'pptx' ? 'geometry' : design?.theme ?? 'waves'
        await c.query(
          'INSERT INTO presentations(presentation_id,owner_id,title,theme,subject,updated_at) VALUES($1,$2,$3,$4,$5,now())',
          [deck, owner, preview.title, theme, null]
        )
        await c.query(
          "INSERT INTO deck_revisions(rid,presentation_id,title,theme,subject,status) VALUES($1,$2,$3,$4,$5,'Working')",
          [rid, deck, preview.title, theme, null]
        )
      }
      if (offset + added.length > 200) throw new BadRequestException('INTAKE_SIZE')
      for (const [i, s] of added.entries())
        if (s.visual.template === 'sheet') s.visual.number = offset + i + 1
      await c.query(
        'INSERT INTO presentation_media(asset_id,presentation_id,mime,bytes) SELECT asset_id,$2,mime,bytes FROM content_intake_media WHERE intake=$1',
        [id, deck]
      )
      if (original) {
        const combined = content({ ...original, slides: [...original.slides, ...added] })
        if (Buffer.byteLength(JSON.stringify(combined)) > 1960000)
          throw new BadRequestException('INTAKE_SIZE')
        await saveWorkingContent(c, deck, rid, combined)
      } else {
        if (row.target_id) {
          const prior = (
            await c.query(
              'SELECT coalesce(sum(octet_length(to_jsonb(s)::text)),0)::int n FROM slides s WHERE rid=$1',
              [rid]
            )
          ).rows[0].n
          if (prior + Buffer.byteLength(JSON.stringify(added)) > 1960000)
            throw new BadRequestException('INTAKE_SIZE')
        }
        await writeSlides(c, rid, added, offset)
        if (row.target_id)
          await c.query('UPDATE deck_revisions SET edit_version=edit_version+1 WHERE rid=$1', [rid])
      }
      if (preview.source === 'ai') {
        if (
          preview.sourceSlide &&
          !(
            await c.query('SELECT 1 FROM slides WHERE rid=$1 AND slide_id=$2', [
              rid,
              preview.sourceSlide,
            ])
          ).rowCount
        )
          throw new ConflictException('STALE_REVISION')
        await c.query(
          'INSERT INTO ai_slide_reviews SELECT rid,slide_id,digest,$3 FROM ai_slide_content WHERE rid=$1 AND slide_id=ANY($2::text[])',
          [rid, added.map((s) => s.slideId), preview.sourceSlide ?? null]
        )
      }
      if (preview.source === 'pptx' && Array.isArray(preview.warnings) && preview.warnings.length) {
        const bySlide = new Map<string, { object: string; message: string }[]>()
        for (const w of preview.warnings) {
          if (
            w &&
            typeof w === 'object' &&
            !('kind' in w) &&
            Number.isInteger(w.slide) &&
            w.slide >= 1 &&
            w.slide <= added.length &&
            typeof w.object === 'string' &&
            typeof w.message === 'string'
          ) {
            const sid = added[w.slide - 1].slideId
            const list = bySlide.get(sid) ?? []
            list.push({ object: w.object, message: w.message })
            bySlide.set(sid, list)
          }
        }
        if (bySlide.size) {
          const rows = [...bySlide.entries()].map(([slide_id, warnings]) => ({
            slide_id,
            warnings,
          }))
          await c.query(
            `INSERT INTO slide_import_warnings(rid,slide_id,warnings)
             SELECT $1, r.slide_id, r.warnings
             FROM jsonb_to_recordset($2::jsonb) AS r(slide_id text, warnings jsonb)
             ON CONFLICT(rid,slide_id) DO UPDATE SET warnings=excluded.warnings`,
            [rid, JSON.stringify(rows)]
          )
        }
      }
      await c.query('UPDATE presentations SET updated_at=now() WHERE presentation_id=$1', [deck])
      await c.query(
        'UPDATE content_intakes SET draft=NULL,result_id=$2,result_rid=$3,confirmation=$4 WHERE id=$1',
        [id, deck, rid, signature]
      )
      await c.query('DELETE FROM content_intake_media WHERE intake=$1', [id])
      return { deck, rid }
    })
  }
}
