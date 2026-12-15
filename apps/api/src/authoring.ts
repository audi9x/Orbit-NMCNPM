import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import { randomUUID } from 'node:crypto'
import { forkQuizDrafts, quizSourceContent, invalidateQuizSources } from './quiz-sources'
import { isDeepStrictEqual } from 'node:util'
import type { PoolClient } from 'pg'
import {
  assetId,
  newSlide,
  projectSlide,
  themes,
  toCanvas,
  type DocumentContent,
  type DraftSlide,
  type EditorDocument,
} from '@classroom/slides'
import { Database } from './database'
import { Identity } from './identity'
import { access, hash, slideId, uuid } from './config'

const columns =
  'slide_id AS "slideId",schema_version AS "schemaVersion",layout,title,elements,visual,notes'
function stringValue(v: unknown, limit: number, nonempty = false): string {
  if (typeof v !== 'string' || v.length > limit || (nonempty && !v.trim()) || v.includes('\0'))
    throw new BadRequestException('INVALID_DOCUMENT')
  return v
}
type AuthoringSlideWarning = { object: string; message: string }
export type AuthoringDocument = EditorDocument & {
  aiSlides?: string[]
  slideWarnings?: Record<string, AuthoringSlideWarning[]>
}

function normalizeVisualDefaults(visual: any): any {
  if (!visual || typeof visual !== 'object' || Array.isArray(visual)) return visual
  const cleaned = Object.fromEntries(Object.entries(visual).filter(([, v]) => v !== undefined))
  if (!Array.isArray(cleaned.objects)) return cleaned
  return {
    ...cleaned,
    objects: cleaned.objects.map((obj: any) => {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj
      const entries = Object.entries(obj).filter(([k, v]) => {
        if (v === undefined) return false
        if (obj.type === 'image' && k === 'fit' && v === 'contain') return false
        if (obj.type === 'text' && (k === 'bold' || k === 'italic') && v === false) return false
        return true
      })
      return Object.fromEntries(entries)
    }),
  }
}

function readDraft(input: any): DraftSlide {
  try {
    const projected = projectSlide(input)
    if (
      !isDeepStrictEqual(input.elements, projected.elements) ||
      (projected.schemaVersion !== 1 &&
        !isDeepStrictEqual(normalizeVisualDefaults(input.visual), projected.visual))
    )
      throw new UnprocessableEntityException('UNSUPPORTED_SLIDE_FIELDS')
    const notes = stringValue(input.notes, 32000)
    slideId(projected.slideId)
    stringValue(projected.title, 300, true)
    return { ...toCanvas(projected), notes }
  } catch (e) {
    if (e instanceof UnprocessableEntityException) throw e
    throw new BadRequestException('INVALID_SLIDE_CONTENT')
  }
}
export function content(data: any): DocumentContent {
  if (
    !data ||
    !Array.isArray(data.slides) ||
    !data.slides.length ||
    data.slides.length > 200 ||
    (data.theme !== null && (typeof data.theme !== 'string' || !Object.hasOwn(themes, data.theme)))
  )
    throw new BadRequestException('INVALID_DOCUMENT')
  const slides: DraftSlide[] = data.slides.map((s: any) => {
    if (s?.schemaVersion !== 3) throw new BadRequestException('CANVAS_REQUIRED')
    return readDraft(s)
  })
  if (new Set(slides.map((s) => s.slideId)).size !== slides.length)
    throw new BadRequestException('DUPLICATE_SLIDE')
  return {
    title: stringValue(data.title, 120, true).trim(),
    theme: data.theme,
    subject: data.subject === null ? null : stringValue(data.subject, 300),
    slides,
  }
}
export async function writeSlides(c: PoolClient, rid: string, slides: DraftSlide[], offset = 0) {
  await c.query(
    `INSERT INTO slides(rid,slide_id,position,schema_version,layout,title,elements,notes,visual)
     SELECT $1, v->>'slideId', pos+$3::int, 3, v->>'layout', v->>'title', v->'elements', v->>'notes', v->'visual'
     FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS s(v,pos)`,
    [rid, JSON.stringify(slides), offset]
  )
}
export async function current(c: PoolClient, id: string) {
  const r = await c.query(
    `SELECT r.rid,r.status,r.version_no AS version,r.edit_version AS "editVersion",COALESCE(r.title,p.title) AS title,
       CASE WHEN r.title IS NULL THEN p.theme ELSE r.theme END AS theme,
       CASE WHEN r.title IS NULL THEN p.subject ELSE r.subject END AS subject
     FROM deck_revisions r JOIN presentations p USING(presentation_id)
     WHERE p.presentation_id=$1 ORDER BY (r.status='Working') DESC,r.version_no DESC LIMIT 1`,
    [id]
  )
  if (!r.rowCount) throw new NotFoundException()
  return r.rows[0]
}
// The caller holds the presentation lock. Forking leaves every existing session on its own revision.
export async function copyForEditing(c: PoolClient, id: string, r: Awaited<ReturnType<typeof current>>, rid: string = randomUUID(), keepQuizApproval = true) {
  await c.query('SELECT rid FROM deck_revisions WHERE rid=$1 FOR SHARE', [r.rid])
  await c.query(
    "INSERT INTO deck_revisions(rid,presentation_id,status,version_no,title,theme,subject) VALUES($1,$2,'Working',$3,$4,$5,$6)",
    [rid, id, r.version + 1, r.title, r.theme, r.subject]
  )
  await c.query(
    'INSERT INTO slides(rid,slide_id,position,schema_version,layout,title,elements,notes,visual) SELECT $1,slide_id,position,schema_version,layout,title,elements,notes,visual FROM slides WHERE rid=$2',
    [rid, r.rid]
  )
  await forkQuizDrafts(c, r.rid, rid, keepQuizApproval)
  await c.query(
    'INSERT INTO ai_slide_reviews SELECT $1,slide_id,approved_digest,source_slide_id FROM ai_slide_reviews WHERE rid=$2',
    [rid, r.rid]
  )
  await c.query(
    'INSERT INTO slide_import_warnings(rid,slide_id,warnings) SELECT $1,slide_id,warnings FROM slide_import_warnings WHERE rid=$2',
    [rid, r.rid]
  )
  return rid
}

async function completeRevision(c: PoolClient, rid: string) {
  await c.query(
    'UPDATE ai_slide_reviews a SET approved_digest=s.digest FROM ai_slide_content s WHERE a.rid=$1 AND a.rid=s.rid AND a.slide_id=s.slide_id',
    [rid]
  )
  await c.query("UPDATE deck_revisions SET status='Sealed',edit_version=edit_version+1 WHERE rid=$1", [rid])
}

function parseAiTouched(value: unknown): string[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > 200)
    throw new BadRequestException('INVALID_DOCUMENT')
  return [...new Set(value.map(slideId))]
}

export async function saveWorkingContent(
  c: PoolClient,
  id: string,
  rid: string,
  d: DocumentContent,
  aiTouchedSlides: string[] = []
) {
  const assets = new Set(
    d.slides.flatMap((s) =>
      s.visual.objects.flatMap((o) =>
        o.type === 'image' && assetId.test(o.asset) ? [o.asset.toLowerCase()] : []
      )
    )
  )
  if (assets.size) {
    const valid = await c.query(
      'SELECT asset_id FROM presentation_media WHERE presentation_id=$1 AND asset_id=ANY($2::uuid[])',
      [id, [...assets]]
    )
    if (valid.rowCount !== assets.size) throw new BadRequestException('INVALID_MEDIA')
  }
  const priorSources = await quizSourceContent(c, rid)
  await c.query('DELETE FROM slides WHERE rid=$1', [rid])
  await writeSlides(c, rid, d.slides)
  const invalidatedQuizzes = await invalidateQuizSources(c, rid, priorSources)
  await c.query(
    'DELETE FROM ai_slide_reviews a WHERE rid=$1 AND NOT EXISTS(SELECT 1 FROM slides s WHERE s.rid=a.rid AND s.slide_id=a.slide_id)',
    [rid]
  )
  await c.query(
    'DELETE FROM slide_import_warnings w WHERE rid=$1 AND NOT EXISTS(SELECT 1 FROM slides s WHERE s.rid=w.rid AND s.slide_id=w.slide_id)',
    [rid]
  )
  await c.query(
    "UPDATE ai_slide_reviews a SET approved_digest='' FROM ai_slide_content s WHERE a.rid=$1 AND a.rid=s.rid AND a.slide_id=s.slide_id AND a.approved_digest<>s.digest",
    [rid]
  )
  if (aiTouchedSlides.length) {
    await c.query(
      `INSERT INTO ai_slide_reviews(rid,slide_id,approved_digest,source_slide_id)
       SELECT rid,slide_id,'',slide_id FROM slides WHERE rid=$1 AND slide_id=ANY($2::text[])
       ON CONFLICT(rid,slide_id) DO UPDATE SET approved_digest=''`,
      [rid, aiTouchedSlides]
    )
  }
  await c.query(
    'UPDATE deck_revisions SET edit_version=edit_version+1,title=$2,theme=$3,subject=$4 WHERE rid=$1',
    [rid, d.title, d.theme, d.subject]
  )
  return invalidatedQuizzes
}
async function pendingAI(c: PoolClient, rid: string): Promise<string[]> {
  return (
    await c.query(
      "SELECT slide_id FROM ai_slide_reviews WHERE rid=$1 AND approved_digest='' ORDER BY slide_id",
      [rid]
    )
  ).rows.map((r) => r.slide_id)
}
export async function document(c: PoolClient, id: string): Promise<AuthoringDocument> {
  const r = await current(c, id)
  const { rows } = await c.query(
    'SELECT ' + columns + ' FROM slides WHERE rid=$1 ORDER BY position',
    [r.rid]
  )
  const aiRows = (
    await c.query(
      "SELECT slide_id, approved_digest='' AS pending FROM ai_slide_reviews WHERE rid=$1 ORDER BY slide_id",
      [r.rid]
    )
  ).rows
  const aiSlides = aiRows.map((row) => row.slide_id as string)
  const aiPending = aiRows.filter((row) => row.pending).map((row) => row.slide_id as string)
  const warningRows = (
    await c.query(
      'SELECT slide_id, warnings FROM slide_import_warnings WHERE rid=$1 ORDER BY slide_id',
      [r.rid]
    )
  ).rows
  const slideWarnings: Record<string, AuthoringSlideWarning[]> = {}
  for (const row of warningRows) {
    if (!Array.isArray(row.warnings)) continue
    const items = row.warnings.filter(
      (w: any): w is AuthoringSlideWarning =>
        Boolean(
          w &&
            typeof w === 'object' &&
            typeof w.object === 'string' &&
            typeof w.message === 'string'
        )
    )
    if (items.length) slideWarnings[row.slide_id as string] = items
  }
  return {
    id,
    ...r,
    aiPending,
    ...(aiSlides.length ? { aiSlides } : {}),
    ...(Object.keys(slideWarnings).length ? { slideWarnings } : {}),
    slides: rows.map(readDraft),
  }
}
@Injectable()
export class Authoring {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity
  ) {}
  async owned(c: PoolClient, req: IncomingMessage, id: string, write: boolean) {
    if (write) access(req, 'teacher', true)
    const owner = await this.identity.teacher(req, c)
    const deck = await c.query(
      'SELECT presentation_id FROM presentations WHERE presentation_id=$1 AND owner_id=$2' +
        (write ? ' FOR UPDATE' : ''),
      [id, owner]
    )
    if (!deck.rowCount) throw new NotFoundException()
  }
  get(req: IncomingMessage, id: string) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, false)
      return document(c, id)
    }, true)
  }
  remove(req:IncomingMessage,id:string) {
    return this.db.transaction(async c=>{
      await this.owned(c,req,id,true)
      const revisions=(await c.query('SELECT rid FROM deck_revisions WHERE presentation_id=$1 FOR UPDATE',[id])).rows.map(r=>r.rid)
      const sessions=await c.query('SELECT rid,status FROM presentation_sessions WHERE rid=ANY($1::text[])',[revisions])
      if(sessions.rows.some(s=>s.status==='Active')) throw new ConflictException('PRESENTATION_ACTIVE')
      const retained=[...new Set(sessions.rows.map(s=>s.rid))]
      const discarded=revisions.filter(r=>!retained.includes(r))
      await c.query('DELETE FROM content_intakes WHERE target_id=$1 OR result_id=$1',[id])
      // Keep exactly the quiz editions referenced by a session run.
      const editions=(await c.query('SELECT eid FROM quiz_editions e WHERE rid=ANY($1::text[]) AND NOT EXISTS(SELECT 1 FROM quiz_runs q WHERE q.eid=e.eid)',[revisions])).rows.map(r=>r.eid)
      for(const table of ['quiz_sources','quiz_options','quiz_questions','quiz_editions'])
        await c.query('DELETE FROM '+table+' WHERE eid=ANY($1::uuid[])',[editions])
      await c.query('DELETE FROM quiz_definitions d WHERE rid=ANY($1::text[]) AND NOT EXISTS(SELECT 1 FROM quiz_editions e WHERE e.qid=d.qid)',[revisions])
      const assets=await c.query(`SELECT DISTINCT s.rid,m.asset_id FROM slides s
        CROSS JOIN LATERAL jsonb_array_elements(s.visual->'objects') obj
        JOIN presentation_media m ON m.asset_id::text=LOWER(obj->>'asset') AND m.presentation_id=$2
        WHERE s.rid=ANY($1::text[]) AND obj->>'type'='image'`,[retained,id])
      await c.query('INSERT INTO historical_slide_media SELECT asset_id,mime,bytes FROM presentation_media WHERE presentation_id=$1 AND asset_id=ANY($2::uuid[])',[id,assets.rows.map(a=>a.asset_id)])
      await c.query('INSERT INTO historical_revision_media SELECT rid,asset_id FROM jsonb_to_recordset($1::jsonb) AS a(rid text,asset_id uuid)',[JSON.stringify(assets.rows)])
      await c.query('DELETE FROM presentation_media WHERE presentation_id=$1',[id])
      await c.query('DELETE FROM ai_slide_reviews WHERE rid=ANY($1::text[])',[revisions])
      await c.query('DELETE FROM slide_import_warnings WHERE rid=ANY($1::text[])',[revisions])
      await c.query('DELETE FROM slides WHERE rid=ANY($1::text[])',[discarded])
      await c.query('DELETE FROM deck_revisions WHERE rid=ANY($1::text[])',[discarded])
      await c.query(`UPDATE deck_revisions r SET presentation_id=NULL,title=coalesce(r.title,p.title),
        theme=CASE WHEN r.title IS NULL THEN p.theme ELSE r.theme END,
        subject=CASE WHEN r.title IS NULL THEN p.subject ELSE r.subject END
        FROM presentations p WHERE r.presentation_id=p.presentation_id AND p.presentation_id=$1`,[id])
      await c.query('DELETE FROM presentations WHERE presentation_id=$1',[id])
      return {deleted:true}
    })
  }
  create(req: IncomingMessage, body: any) {
    access(req, 'teacher', true)
    const title = stringValue(body?.title, 120, true).trim()
    return this.db.transaction(async (c) => {
      const owner = await this.identity.teacher(req, c),
        id = body.requestId === undefined ? randomUUID() : uuid(body.requestId),
        rid = randomUUID(),
        theme = 'space'
      const created = await c.query(
        'INSERT INTO presentations(presentation_id,owner_id,title,theme,subject,updated_at) VALUES($1,$2,$3,$4,$5,now()) ON CONFLICT (presentation_id) DO NOTHING',
        [id, owner, title, theme, themes[theme]]
      )
      if (!created.rowCount) {
        const prior = await c.query(
          `SELECT r.rid FROM presentations p JOIN deck_revisions r USING(presentation_id)
           WHERE p.presentation_id=$1 AND p.owner_id=$2 AND p.title=$3 AND r.version_no=1`,
          [id, owner, title]
        )
        if (!prior.rowCount) throw new ConflictException('CREATION_CONFLICT')
        return { id, rid: prior.rows[0].rid }
      }
      await c.query(
        "INSERT INTO deck_revisions(rid,presentation_id,title,theme,subject,status) VALUES($1,$2,$3,$4,$5,'Working')",
        [rid, id, title, theme, themes[theme]]
      )
      await writeSlides(c, rid, [newSlide(title, theme, 1, randomUUID(), randomUUID())])
      return { id, rid }
    })
  }
  fork(req: IncomingMessage, id: string, body: any) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, true)
      const r = await current(c, id)
      if (r.status === 'Working') return document(c, id)
      if (r.rid !== body?.rid) throw new ConflictException('STALE_REVISION')
      await copyForEditing(c, id, r, randomUUID(), false)
      await c.query('UPDATE presentations SET updated_at=now() WHERE presentation_id=$1', [id])
      return document(c, id)
    })
  }
  saveForPresentation(req: IncomingMessage, id: string, body: any) {
    const incoming = content(body.document)
    const aiTouched = parseAiTouched(body.aiTouchedSlides)
    const requestId = uuid(body.requestId)
    // A fork can be recognized on a retry even if the HTTP response was lost.
    const forkId = 'save-' + hash(JSON.stringify([id, body.rid, body.editVersion, requestId]))
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, true)
      const previous = await document(c, id)
      const sameBase = previous.rid === body.rid && previous.editVersion === body.editVersion
      const unchanged = isDeepStrictEqual(incoming, {
        title: previous.title, theme: previous.theme, subject: previous.subject, slides: previous.slides,
      })
      if (previous.status === 'Sealed' && unchanged) {
        const retriedFirstSave = previous.rid === body.rid && previous.editVersion === body.editVersion + 2
        if ((sameBase && !aiTouched.length) || retriedFirstSave || previous.rid === forkId) return previous
      }
      if (!sameBase) throw new ConflictException('STALE_REVISION')
      const rid = previous.status === 'Working'
        ? previous.rid
        : await copyForEditing(c, id, previous, forkId)
      await c.query('SELECT rid FROM deck_revisions WHERE rid=$1 FOR UPDATE', [rid])
      const invalidatedQuizzes = await saveWorkingContent(c, id, rid, incoming, aiTouched)
      await completeRevision(c, rid)
      await c.query('UPDATE presentations SET updated_at=now() WHERE presentation_id=$1', [id])
      const doc = await document(c, id)
      return invalidatedQuizzes.length ? { ...doc, invalidatedQuizzes } : doc
    })
  }
  change(req: IncomingMessage, id: string, body: any, seal: boolean) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, true)
      const r = await current(c, id)
      if (r.status !== 'Working' || r.rid !== body?.rid || r.editVersion !== body?.editVersion)
        throw new ConflictException('STALE_REVISION')
      await c.query('SELECT rid FROM deck_revisions WHERE rid=$1 FOR UPDATE', [r.rid])
      let invalidatedQuizzes: string[] = []
      if (seal) {
        const pending = await pendingAI(c, r.rid)
        if (pending.length) {
          if (
            !Array.isArray(body.approveAI) ||
            !body.approveAI.every((x: unknown) => typeof x === 'string') ||
            !isDeepStrictEqual([...new Set(body.approveAI)].sort(), [...pending].sort())
          )
            throw new ConflictException('AI_REVIEW_REQUIRED')
        }
        await completeRevision(c, r.rid)
      } else {
        const d = content(body.document)
        const aiTouched = parseAiTouched(body.aiTouchedSlides)
        invalidatedQuizzes = await saveWorkingContent(c, id, r.rid, d, aiTouched)
      }
      await c.query('UPDATE presentations SET updated_at=now() WHERE presentation_id=$1', [id])
      const doc = await document(c, id)
      return invalidatedQuizzes.length ? { ...doc, invalidatedQuizzes } : doc
    })
  }
  upload(req: IncomingMessage, id: string, bytes: unknown, mime: string, rid: unknown) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, true)
      const r = await current(c, id)
      if (r.rid !== rid) throw new ConflictException('STALE_REVISION')
      if (!Buffer.isBuffer(bytes) || bytes.length < 16 || bytes.length > 4 * 1024 * 1024)
        throw new BadRequestException('INVALID_IMAGE')
      const png =
        mime === 'image/png' &&
        bytes.length >= 33 &&
        bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
        bytes.toString('ascii', 12, 16) === 'IHDR'
      const jpg =
        mime === 'image/jpeg' &&
        bytes.readUInt16BE(0) === 0xffd8 &&
        bytes.readUInt16BE(bytes.length - 2) === 0xffd9
      const webp =
        mime === 'image/webp' &&
        bytes.toString('ascii', 0, 4) === 'RIFF' &&
        bytes.toString('ascii', 8, 12) === 'WEBP' &&
        bytes.readUInt32LE(4) + 8 === bytes.length
      if (!png && !jpg && !webp) throw new BadRequestException('INVALID_IMAGE')
      const asset = randomUUID()
      await c.query(
        'INSERT INTO presentation_media(asset_id,presentation_id,mime,bytes) VALUES($1,$2,$3,$4)',
        [asset, id, mime, bytes]
      )
      return { asset }
    })
  }
  ownerMedia(req: IncomingMessage, id: string, asset: string) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, false)
      const { rows } = await c.query(
        'SELECT bytes,mime FROM presentation_media WHERE presentation_id=$1 AND asset_id=$2',
        [id, uuid(asset)]
      )
      if (!rows.length) throw new NotFoundException()
      return rows[0]
    }, true)
  }
}
