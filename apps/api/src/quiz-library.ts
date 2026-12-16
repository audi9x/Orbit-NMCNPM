import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type { QuizDefinition, QuizQuestion, QuizLibrary } from '@classroom/slides'
import { Database } from './database'
import { Identity } from './identity'
import { hash, uuid, slideId } from './config'
import { projectSlide, slideBodyText } from '@classroom/slides'
import { generateQuiz } from './gemini'
export function invalid(code = 'INVALID_QUIZ'): never {
  throw new BadRequestException(code)
}
export function shortText(x: unknown, max: number) {
  if (typeof x !== 'string' || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(x)) return invalid()
  const s = x.trim().normalize('NFC')
  if (s.length > max) return invalid()
  return s
}
export function integer(x: unknown, min: number, max: number) {
  if (typeof x !== 'number' || !Number.isSafeInteger(x) || x < min || x > max) return invalid()
  return x
}
export function validateQuiz(questions: QuizQuestion[], title: string) {
  if (
    !title ||
    !questions.length ||
    questions.some(
      (q) =>
        !q.stem ||
        !q.explanation ||
        !q.sources.length ||
        !Number.isSafeInteger(q.points) || q.points < 1 || q.points > 1000 ||
        q.options.length < 2 ||
        q.options.length > 4 ||
        q.correct === null ||
        q.correct < 0 ||
        q.correct >= q.options.length ||
        q.options.some((v) => !v) ||
        new Set(q.options.map((v) => v.toLocaleLowerCase('vi'))).size !== q.options.length
    )
  )
    invalid('QUIZ_INCOMPLETE')
}
export async function editionQuestions(c: PoolClient, eid: string): Promise<QuizQuestion[]> {
  return (
    await c.query(
      'SELECT id,stem,options,points,correct,explanation,sources FROM quiz_content WHERE eid=$1 ORDER BY position',
      [eid]
    )
  ).rows
}
export function parseQuizQuestion(x: any): QuizQuestion {
  if (
    !x ||
    typeof x !== 'object' ||
    Array.isArray(x) ||
    !Array.isArray(x.sources) ||
    x.sources.length > 50 ||
    !Array.isArray(x.options) ||
    x.options.length < 2 ||
    x.options.length > 4
  )
    return invalid()
  return {
    id: uuid(x.id),
    stem: shortText(x.stem, 1000),
    options: x.options.map((v: unknown) => shortText(v, 500)),
    correct: x.correct === null ? null : integer(x.correct, 0, x.options.length - 1),
    explanation: shortText(x.explanation, 1500),
    points: integer(x.points ?? 1, 1, 1000),
    sources: [...new Set<string>(x.sources.map(slideId))].sort(),
  }
}
@Injectable()
export class QuizLibraryService {
  private readonly rates = new Map<string, number[]>()
  private readonly active = new Set<string>()
  private readonly inFlightSuggest = new Map<string, string>()
  private readonly suggestCache = new Map<
    string,
    { signature: string; result: unknown; expiresAt: number }
  >()
  constructor(
    private readonly db: Database,
    private readonly identity: Identity
  ) {}
  private async scope(c: PoolClient, req: IncomingMessage, rid: string, lock = false) {
    const user = await this.identity.teacher(req, c)
    const revision = (
      await c.query(
        'SELECT r.status,r.edit_version FROM deck_revisions r JOIN presentations p USING(presentation_id) WHERE rid=$1 AND owner_id=$2' +
          (lock ? ' FOR UPDATE OF r' : ''),
        [rid, user]
      )
    ).rows[0]
    if (!revision) throw new NotFoundException()
    return { user, status: revision.status, version: revision.edit_version }
  }
  list(req: IncomingMessage, rid: string): Promise<QuizLibrary> {
    return this.db.transaction(async (c) => {
      const source = await this.scope(c, req, rid)
      const slideRows = (
        await c.query(
          'SELECT slide_id AS "slideId",schema_version AS "schemaVersion",layout,title,elements,visual FROM slides WHERE rid=$1 ORDER BY position',
          [rid]
        )
      ).rows
      const slides = slideRows.map((row) => {
        const projected = projectSlide(row)
        return { id: projected.slideId, title: projected.title, text: slideBodyText(projected) }
      })
      const defs = await c.query(
        `SELECT d.qid AS id,e.eid,e.version,e.title,e.seconds,e.approved FROM quiz_definitions d
        JOIN quiz_editions e ON e.qid=d.qid AND e.version=d.head WHERE d.rid=$1 ORDER BY e.saved_at,d.qid`,
        [rid]
      )
      const definitions: QuizDefinition[] = []
      for (const { eid, ...d } of defs.rows)
        definitions.push({ ...d, questions: await editionQuestions(c, eid) } as QuizDefinition)
      return { rid, sourceVersion: source.version, slides, definitions }
    }, true)
  }
  async suggest(req: IncomingMessage, rid: string, input: any, cancel: AbortSignal) {
    if (!Array.isArray(input?.sources) || !input.sources.length || input.sources.length > 50)
      invalid('INVALID_SOURCE')
    const ids = [...new Set<string>(input.sources.map(slideId))]
    const count = integer(input.count, 1, 10)
    let avoidStems: string[] = []
    if (input.avoidStems !== undefined) {
      if (!Array.isArray(input.avoidStems) || input.avoidStems.length > 20) invalid()
      avoidStems = input.avoidStems.map((s: unknown) => shortText(s, 1000)).filter(Boolean)
    }
    const baseTitle = input.baseTitle === undefined ? '' : shortText(input.baseTitle, 160)
    const requestId = input.requestId === undefined ? undefined : uuid(input.requestId)

    const { user, sources } = await this.db.transaction(async (c) => {
      const scope = await this.scope(c, req, rid)
      if (input.sourceVersion !== scope.version) throw new ConflictException('STALE_SOURCE')
      const rows = (
        await c.query(
          'SELECT slide_id AS "slideId",schema_version AS "schemaVersion",layout,title,elements,visual FROM slides WHERE rid=$1 AND slide_id=ANY($2::text[]) ORDER BY position',
          [rid, ids]
        )
      ).rows
      if (rows.length !== ids.length) invalid('INVALID_SOURCE')
      return {
        user: scope.user,
        sources: rows.map((row) => {
          const slide = projectSlide(row)
          return { id: slide.slideId, title: slide.title, text: slideBodyText(slide) }
        }),
      }
    }, true)
    if (sources.reduce((size, s) => size + s.title.length + s.text.length, 0) > 48000)
      invalid('QUIZ_SOURCE_LIMIT')

    const now = Date.now()
    for (const [k, v] of this.rates) if (v.at(-1)! <= now - 60000) this.rates.delete(k)
    for (const [k, v] of this.suggestCache) if (v.expiresAt <= now) this.suggestCache.delete(k)

    const signature = hash(
      JSON.stringify([rid, ids, count, input.sourceVersion, avoidStems, baseTitle])
    )
    const reqKey = requestId ? user + ':' + requestId : ''
    if (reqKey) {
      const cached = this.suggestCache.get(reqKey)
      if (cached) {
        if (cached.signature !== signature) throw new ConflictException('IDEMPOTENCY_CONFLICT')
        const latest = await this.db.transaction((c) => this.scope(c, req, rid), true)
        if (latest.version !== input.sourceVersion) throw new ConflictException('STALE_SOURCE')
        return cached.result
      }
      const inFlight = this.inFlightSuggest.get(reqKey)
      if (inFlight !== undefined) {
        if (inFlight !== signature) throw new ConflictException('IDEMPOTENCY_CONFLICT')
        throw new ConflictException('AI_PROCESSING')
      }
    }

    const deckBucketKey = 'deck:' + user + ':' + rid
    const ownerBucketKey = 'owner:' + user
    const deckRecent = (this.rates.get(deckBucketKey) || []).filter((t) => t > now - 60000)
    const ownerRecent = (this.rates.get(ownerBucketKey) || []).filter((t) => t > now - 60000)
    if (
      this.active.has(user) ||
      this.active.size >= 4 ||
      deckRecent.length >= 8 ||
      ownerRecent.length >= 30
    ) {
      const oldest = deckRecent.length >= 8 ? deckRecent[0] : ownerRecent[0] ?? now
      const retryAfterSeconds =
        deckRecent.length >= 8 || ownerRecent.length >= 30
          ? Math.max(1, Math.ceil((oldest + 60000 - now) / 1000))
          : 5
      throw new HttpException(
        { message: 'QUIZ_AI_RATE', code: 'QUIZ_AI_RATE', retryAfterSeconds },
        429
      )
    }

    this.active.add(user)
    if (reqKey) this.inFlightSuggest.set(reqKey, signature)
    this.rates.set(deckBucketKey, [...deckRecent, now])
    this.rates.set(ownerBucketKey, [...ownerRecent, now])
    try {
      const draft = await generateQuiz(sources, count, cancel, { avoidStems, baseTitle })
      const latest = await this.db.transaction((c) => this.scope(c, req, rid), true)
      if (latest.version !== input.sourceVersion) throw new ConflictException('STALE_SOURCE')
      const response = { draft, sourceVersion: latest.version, sources }
      if (reqKey) {
        if (this.suggestCache.size >= 1000) {
          const first = this.suggestCache.keys().next().value
          if (first !== undefined) this.suggestCache.delete(first)
        }
        this.suggestCache.set(reqKey, {
          signature,
          result: response,
          expiresAt: Date.now() + 30 * 60_000,
        })
      }
      return response
    } finally {
      this.active.delete(user)
      if (reqKey) this.inFlightSuggest.delete(reqKey)
    }
  }
  save(req: IncomingMessage, rid: string, input: any) {
    if (
      !input ||
      typeof input.approve !== 'boolean' ||
      !Array.isArray(input.questions) ||
      input.questions.length > 40
    )
      invalid()
    const id = uuid(input.id),
      request = uuid(input.requestId),
      expected = integer(input.expectedVersion, 0, 1000000),
      title = shortText(input.title, 160),
      seconds = integer(input.seconds, 0, 86400),
      questions: QuizQuestion[] = input.questions.map(parseQuizQuestion)
    if (!title || new Set(questions.map((q) => q.id)).size !== questions.length) invalid()
    if (input.approve) validateQuiz(questions, title)
    const digest = hash(
      JSON.stringify([
        expected,
        input.sourceVersion ?? null,
        title,
        seconds,
        input.approve,
        questions,
      ])
    )
    return this.db.transaction(async (c) => {
      const { user, status, version: sourceVersion } = await this.scope(c, req, rid, true)
      const old = (
        await c.query(
          'SELECT version,digest FROM quiz_editions WHERE rid=$1 AND qid=$2 AND request_id=$3',
          [rid, id, request]
        )
      ).rows[0]
      if (old) {
        if (old.digest !== digest) throw new ConflictException('IDEMPOTENCY_CONFLICT')
        return { id, version: old.version }
      }
      if (status === 'Working' && input.sourceVersion !== sourceVersion)
        throw new ConflictException('STALE_SOURCE')
      const head = (await c.query('SELECT rid,head FROM quiz_definitions WHERE qid=$1', [id]))
        .rows[0]
      if (head && head.rid !== rid) throw new NotFoundException()
      if ((head?.head ?? 0) !== expected) throw new ConflictException('STALE_QUIZ')
      const sources = [...new Set(questions.flatMap((q) => q.sources))]
      if (
        (
          await c.query('SELECT slide_id FROM slides WHERE rid=$1 AND slide_id=ANY($2::text[])', [
            rid,
            sources,
          ])
        ).rowCount !== sources.length
      )
        invalid('INVALID_SOURCE')
      if (!head) await c.query('INSERT INTO quiz_definitions(qid,rid) VALUES($1,$2)', [id, rid])
      const eid = randomUUID(),
        version = expected + 1
      await c.query(
        'INSERT INTO quiz_editions(eid,qid,rid,version,title,seconds,approved,author,request_id,digest) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
        [eid, id, rid, version, title, seconds, input.approve, user, request, digest]
      )
      for (const [i, q] of questions.entries()) {
        await c.query('INSERT INTO quiz_questions VALUES($1,$2,$3,$4,$5,$6,$7)', [
          eid,
          q.id,
          i,
          q.stem,
          q.explanation,
          q.points,
          q.correct,
        ])
        await c.query(
          'INSERT INTO quiz_options SELECT $1,$2,(n-1)::smallint,label FROM unnest($3::text[]) WITH ORDINALITY o(label,n)',
          [eid, q.id, q.options]
        )
        await c.query('INSERT INTO quiz_sources SELECT $1,$2,$3,x FROM unnest($4::text[]) x', [
          eid,
          q.id,
          rid,
          q.sources,
        ])
      }
      await c.query('UPDATE quiz_definitions SET head=$2 WHERE qid=$1', [id, version])
      return { id, version }
    })
  }
}
