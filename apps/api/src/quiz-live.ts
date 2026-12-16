import {
  ConflictException,
  ForbiddenException,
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
import { QuizReports } from './quiz-reports'
import { editionQuestions, integer, invalid, validateQuiz } from './quiz-library'
import { uuid, hash } from './config'
import { online, quizEvents, resetScene } from './quiz-room'

export interface QuizChangeEvent {
  sid: string
  audience: string
  screen?: boolean
  presenterRev?: number
  controlVersion?: number
}

const fields: Record<string, string[]> = {
  open: ['qid', 'version', 'controlVersion'],
  close: ['run', 'controlVersion'],
  publish: ['run', 'on', 'controlVersion'],
  scene: ['mode', 'run', 'question', 'top', 'controlVersion'],
  award: ['participant', 'points'],
  begin: ['run'],
  submit: ['run', 'answers'],
}
type Choice = { question: string; choice: number }
export function parseQuizCommand(input: any) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
    typeof input.kind !== 'string' || !Object.hasOwn(fields, input.kind))
    return invalid()
  if (Object.keys(input).some((k) => !['requestId', 'kind', ...fields[input.kind]].includes(k)))
    return invalid()
  const cmd: Record<string, any> = { kind: input.kind }
  for (const field of fields[input.kind]) {
    const v = input[field]
    if (['qid', 'participant', 'run'].includes(field)) {
      if (field === 'run' && input.kind === 'scene' && ['slide', 'qr'].includes(input.mode)) {
        if (v !== undefined && v !== null) uuid(v)
        cmd.run = null
        continue
      }
      cmd[field] = uuid(v).toLowerCase()
    } else if (field === 'on') {
      if (typeof v !== 'boolean') invalid()
      cmd.on = v
    } else if (field === 'mode') {
      if (!['slide', 'qr', 'invite', 'prompt', 'answer', 'chart', 'top'].includes(v)) invalid()
      cmd.mode = v
    } else if (field === 'answers') {
      if (!Array.isArray(v) || v.length < 1 || v.length > 40) invalid()
      const answers: Choice[] = v.map((a) => {
        if (!a || typeof a !== 'object' || Array.isArray(a) ||
          Object.keys(a).some((k) => !['question', 'choice'].includes(k))) invalid()
        return { question: uuid(a.question).toLowerCase(), choice: integer(a.choice, 0, 3) }
      })
      if (new Set(answers.map((a) => a.question)).size !== answers.length) invalid()
      cmd.answers = answers.sort((a, b) => a.question.localeCompare(b.question))
    } else if (field === 'question') cmd.question = integer(v ?? 0, 0, 39)
    else if (field === 'top') {
      if (![3, 5].includes(v ?? 3)) invalid()
      cmd.top = v ?? 3
    } else cmd[field] = integer(v, 1, field === 'points' ? 1000 : 2147483647)
  }
  return { cmd, key: uuid(input.requestId) }
}
@Injectable()
export class QuizLive implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout
  private ticking = false
  constructor(private readonly reports: QuizReports) {}
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.tick().catch((err) => {
        console.error('[quiz.tick]', err instanceof Error ? err.message : 'tick_failed')
      })
    }, 750)
    this.timer.unref()
  }
  onModuleDestroy() {
    clearInterval(this.timer)
  }
  private async tick() {
    if (this.ticking) return
    this.ticking = true
    try {
      const { rows } = await this.reports.db.pool.query(
        "SELECT sid FROM quiz_runs WHERE state='Open' AND deadline<=clock_timestamp() ORDER BY deadline LIMIT 50"
      )
      for (const { sid } of rows) {
        const changed = await this.reports.db.transaction(async (c) => {
          await c.query('SELECT sid FROM presentation_sessions WHERE sid=$1 FOR UPDATE', [sid])
          return this.expire(c, sid)
        })
        if (changed) quizEvents.emit('change', { sid, audience: 'all', screen: true })
      }
    } finally {
      this.ticking = false
    }
  }
  private async expire(c: PoolClient, sid: string) {
    const due = await c.query(
      "UPDATE quiz_runs SET state='Closed',closed_at=deadline,closer='deadline',online_at_close=$2 WHERE sid=$1 AND state='Open' AND deadline<=clock_timestamp() RETURNING run_id",
      [sid, online(sid)]
    )
    if (due.rowCount)
      await c.query(
        "UPDATE quiz_room SET scene='slide',run_id=NULL WHERE sid=$1 AND run_id=$2 AND scene IN ('invite','prompt')",
        [sid, due.rows[0].run_id]
      )
    return !!due.rowCount
  }
  async command(req: IncomingMessage, sid: string, role: 'presenter' | 'guest', input: unknown) {
    const { cmd, key } = parseQuizCommand(input)
    if ((role === 'guest') !== ['begin', 'submit'].includes(cmd.kind))
      throw new ForbiddenException()
    const digest = hash(JSON.stringify(cmd)),
      guest = role === 'guest'
    const result = await this.reports.db.transaction(async (c) => {
      const s = await this.reports.principal(c, req, sid, role, guest ? 'share' : true)
      if (s.status === 'Ended' && (guest || cmd.kind !== 'award'))
        throw new GoneException('SESSION_ENDED')
      let guestMemberId: string | null = null
      if (guest) {
        const pRow = (
          await c.query(
            'SELECT member_id FROM session_participants WHERE sid=$1 AND participant_id=$2 FOR UPDATE',
            [sid, s.actor]
          )
        ).rows[0]
        if (!pRow) throw new ForbiddenException()
        guestMemberId = pRow.member_id
      }
      const actor = guest ? 'guest:' + s.actor : 'presenter'
      const previous = (
        await c.query(
          'SELECT digest,ack FROM discussion_receipts WHERE sid=$1 AND actor=$2 AND request_id=$3',
          [sid, actor, key]
        )
      ).rows[0]
      if (previous) {
        if (previous.digest !== digest) throw new ConflictException('IDEMPOTENCY_CONFLICT')
        return { ack: previous.ack }
      }
      const recent = await c.query(
        "SELECT 1 FROM discussion_receipts WHERE sid=$1 AND actor=$2 AND kind LIKE 'quiz.%' AND created_at > now()-interval '1 minute' OFFSET 119 LIMIT 1",
        [sid, actor]
      )
      if (recent.rowCount) {
        throw new HttpException(
          { message: 'QUIZ_RATE_LIMIT', code: 'QUIZ_RATE_LIMIT', retryAfterSeconds: 60 },
          429
        )
      }
      if (cmd.controlVersion && s.control_version !== cmd.controlVersion)
        throw new ConflictException({
          message: 'STALE_CONTROL_VERSION',
          code: 'STALE_CONTROL_VERSION',
          controlVersion: s.control_version,
        })
      const expired = guest ? false : await this.expire(c, sid)
      const now: Date = (await c.query("SELECT date_trunc('milliseconds',clock_timestamp()) t"))
        .rows[0].t
      let ack: Record<string, unknown> = { ok: true },
        audience = 'all',
        screen = false
      if (cmd.kind === 'open') {
        const def = (
          await c.query(
            `SELECT e.* FROM quiz_definitions d JOIN quiz_editions e ON e.qid=d.qid AND e.version=d.head
          WHERE d.rid=$1 AND d.qid=$2 FOR SHARE OF d`,
            [s.rid, cmd.qid]
          )
        ).rows[0]
        if (!def || !def.approved || def.version !== cmd.version)
          throw new ConflictException('QUIZ_NOT_APPROVED')
        const questions = await editionQuestions(c, def.eid)
        validateQuiz(questions, def.title)
        if (
          (
            await c.query("SELECT 1 FROM quiz_runs WHERE sid=$1 AND (qid=$2 OR state='Open')", [
              sid,
              cmd.qid,
            ])
          ).rowCount
        )
          throw new ConflictException('QUIZ_ALREADY_USED_OR_OPEN')
        const id = randomUUID()
        await c.query(
          `INSERT INTO quiz_runs(run_id,sid,rid,qid,eid,state,opened_at,deadline) VALUES($1,$2,$3,$4,$5,'Open',$6,
          CASE WHEN $7::int>0 THEN $6::timestamptz+make_interval(secs=>$7) END)`,
          [id, sid, s.rid, cmd.qid, def.eid, now, def.seconds]
        )
        await c.query(
          'INSERT INTO quiz_guest_eligibility SELECT sid,$2,participant_id FROM session_participants WHERE sid=$1 AND member_id IS NULL',
          [sid, id]
        )
        ack = { id }
      } else if (cmd.kind === 'award') {
        if (
          !(
            await c.query('SELECT 1 FROM session_participants WHERE sid=$1 AND participant_id=$2', [
              sid,
              cmd.participant,
            ])
          ).rowCount
        )
          throw new NotFoundException()
        const id = randomUUID()
        await c.query(
          'INSERT INTO quiz_bonuses(id,sid,participant,awarded_by,points) VALUES($1,$2,$3,$4,$5)',
          [id, sid, cmd.participant, s.actor, cmd.points]
        )
        ack = { id }
        audience = 'host'
      } else {
        const run = cmd.run
          ? (
              await c.query(
                'SELECT * FROM quiz_runs WHERE sid=$1 AND run_id=$2' +
                  (guest ? ' FOR SHARE' : ' FOR UPDATE'),
                [sid, cmd.run]
              )
            ).rows[0]
          : null
        if (cmd.run && !run) throw new NotFoundException()
        if (guest) {
          if (
            guestMemberId === null &&
            !(
              await c.query(
                'SELECT 1 FROM quiz_guest_eligibility WHERE run_id=$1 AND participant=$2',
                [cmd.run, s.actor]
              )
            ).rowCount
          )
            throw new ForbiddenException()
          const prior = (
            await c.query('SELECT id FROM quiz_submissions WHERE run_id=$1 AND participant=$2', [
              cmd.run,
              s.actor,
            ])
          ).rows[0]
          if (prior && cmd.kind === 'submit') throw new ConflictException('ALREADY_SUBMITTED')
          if (run.state !== 'Open' || (run.deadline && run.deadline <= now))
            throw new ConflictException('QUIZ_CLOSED')
          await c.query('INSERT INTO quiz_entries VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [
            sid,
            cmd.run,
            s.actor,
            cmd.kind === 'begin' ? now : run.opened_at,
          ])
          if (cmd.kind === 'submit') {
            const qs = await editionQuestions(c, run.eid)
            const choices = new Map<string, number>(
              cmd.answers.map((a: Choice) => [a.question, a.choice])
            )
            if (
              choices.size !== qs.length ||
              qs.some((q) => !choices.has(q.id) || choices.get(q.id)! >= q.options.length)
            )
              invalid('INCOMPLETE_SUBMISSION')
            const right = qs.filter((q) => choices.get(q.id) === q.correct),
              score = right.reduce((n, q) => n + q.points, 0),
              id = randomUUID()
            await c.query(
              `INSERT INTO quiz_submissions(id,sid,run_id,eid,participant,accepted_at,elapsed_ms,score,correct)
              SELECT $1,$2,$3,$4,$5,$6,GREATEST(0,round(extract(epoch from $6::timestamptz-started_at)*1000)),$7,$8 FROM quiz_entries WHERE run_id=$3 AND participant=$5`,
              [id, sid, cmd.run, run.eid, s.actor, now, score, right.length]
            )
            await c.query(
              'INSERT INTO quiz_answers SELECT $1,$2,x.question,x.choice FROM jsonb_to_recordset($3::jsonb) AS x(question uuid,choice smallint)',
              [id, run.eid, JSON.stringify(cmd.answers)]
            )
            ack = { id, accepted: now.toISOString() }
          }
          audience = s.actor
        } else if (cmd.kind === 'close') {
          if (run.state !== 'Open') throw new ConflictException('QUIZ_CLOSED')
          await c.query(
            "UPDATE quiz_runs SET state='Closed',closed_at=$2,closer='host',online_at_close=$3 WHERE run_id=$1",
            [cmd.run, now, online(sid)]
          )
          await c.query(
            "UPDATE quiz_room SET scene='slide',run_id=NULL WHERE sid=$1 AND run_id=$2 AND scene IN ('invite','prompt')",
            [sid, cmd.run]
          )
          screen = true
        } else if (cmd.kind === 'publish') {
          if (run.state === 'Open') throw new ConflictException('QUIZ_STILL_OPEN')
          if (!cmd.on && run.state !== 'Published')
            throw new ConflictException('QUIZ_NOT_PUBLISHED')
          await c.query(
            "UPDATE quiz_runs SET state='Published',personal=$2,published_at=coalesce(published_at,$3) WHERE run_id=$1",
            [cmd.run, cmd.on, now]
          )
        } else {
          if (run) {
            if (['prompt', 'invite'].includes(cmd.mode) !== (run.state === 'Open'))
              throw new ConflictException('INVALID_SCENE')
            if (cmd.question >= (await editionQuestions(c, run.eid)).length) invalid()
          }
          await resetScene(c, sid)
          await c.query(
            `INSERT INTO quiz_room(sid,scene,run_id,question,top_n) VALUES($1,$2,$3,$4,$5) ON CONFLICT(sid)
            DO UPDATE SET scene=excluded.scene,run_id=excluded.run_id,question=excluded.question,top_n=excluded.top_n`,
            [sid, cmd.mode, cmd.run, cmd.question, cmd.top]
          )
          screen = true
          audience = 'host'
        }
      }
      let presenterRev: number | undefined
      let controlVersion: number | undefined
      if (cmd.controlVersion) {
        controlVersion = s.control_version + 1
        presenterRev = s.presenter_rev + 1
        ack = { ...ack, controlVersion }
        await c.query(
          'UPDATE presentation_sessions SET control_version=$2,presenter_rev=$3 WHERE sid=$1',
          [sid, controlVersion, presenterRev]
        )
      }
      await c.query(
        'INSERT INTO discussion_receipts(sid,actor,request_id,kind,digest,ack) VALUES($1,$2,$3,$4,$5,$6)',
        [sid, actor, key, 'quiz.' + cmd.kind, digest, ack]
      )
      return {
        ack,
        notice: {
          sid,
          audience: expired ? 'all' : audience,
          screen: screen || expired,
          presenterRev,
          controlVersion,
        } satisfies QuizChangeEvent,
      }
    })
    if (result.notice) quizEvents.emit('change', result.notice)
    return result.ack
  }
}
