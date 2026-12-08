import { Injectable, NotFoundException } from '@nestjs/common'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type {
  GuestQuizzes,
  HostReport,
  PersonalRound,
  QuizPerson,
  QuizQuestion,
  QuizRound,
  ResultRow,
  RoundReport,
  SessionItem,
  QuizScene,
} from '@classroom/slides'
import { Database } from './database'
import { guestDisplayNameSql, Identity } from './identity'
import { uuid, classOrigin } from './config'
import { editionQuestions } from './quiz-library'
import { rankQuizRows } from './quiz-ranking'
import { online } from './quiz-room'

const sessionSelect = `SELECT s.sid,s.rid,coalesce(d.title,p.title) AS title,s.class_id AS "classId",s.class_name AS "className",s.status,
  (SELECT min(first_published_at) FROM session_published_slides WHERE sid=s.sid) AS opened,z.ended_at AS ended,
  (SELECT count(*)::int FROM session_participants WHERE sid=s.sid) AS people,
  (SELECT count(*)::int FROM quiz_runs WHERE sid=s.sid) AS "roundCount"
  FROM presentation_sessions s JOIN deck_revisions d USING(rid) LEFT JOIN presentations p USING(presentation_id) LEFT JOIN quiz_room z USING(sid)`
export const runSelect = `SELECT r.run_id AS id,r.qid,r.eid,e.title,
  CASE WHEN r.state='Open' AND r.deadline<=statement_timestamp() THEN 'Closed' ELSE r.state END AS state,
  r.personal,r.opened_at AS opened,r.deadline,r.closed_at AS closed,
  CASE WHEN r.state='Open' AND r.deadline<=statement_timestamp() THEN 'deadline' ELSE r.closer END AS closer,
  r.online_at_close FROM quiz_runs r JOIN quiz_editions e USING(eid) WHERE r.sid=$1`
function publicRound(r: any): QuizRound {
  return {
    id: r.id,
    qid: r.qid,
    title: r.title,
    state: r.state,
    personal: r.personal,
    opened: r.opened,
    deadline: r.deadline,
    closed: r.closed,
    closer: r.closer,
  }
}
function empty(p: QuizPerson, rounds: number, bonus: number): ResultRow {
  return {
    ...p,
    rank: null,
    score: 0,
    submitted: 0,
    entered: 0,
    right: 0,
    wrong: 0,
    elapsedMs: null,
    last: null,
    bonus,
    per: Array(rounds).fill(null),
    answers: null,
    receipt: null,
    status: 'Chưa nộp',
  }
}
async function editionsQuestionsMap(
  c: PoolClient,
  eids: string[]
): Promise<Map<string, QuizQuestion[]>> {
  const map = new Map<string, QuizQuestion[]>()
  if (!eids.length) return map
  const { rows } = await c.query(
    'SELECT eid,id,stem,options,points,correct,explanation,sources FROM quiz_content WHERE eid=ANY($1::uuid[]) ORDER BY eid,position',
    [eids]
  )
  for (const { eid, ...q } of rows) {
    const list = map.get(eid)
    if (list) list.push(q as QuizQuestion)
    else map.set(eid, [q as QuizQuestion])
  }
  return map
}
@Injectable()
export class QuizReports {
  constructor(
    readonly db: Database,
    readonly identity: Identity
  ) {}
  async principal(
    c: PoolClient,
    req: IncomingMessage,
    sid: string,
    role: 'guest' | 'presenter' | 'projector',
    lock: boolean | 'share' = false
  ) {
    const s = (
      await c.query(
        'SELECT sid,rid,creator_id,status,control_version,presenter_rev FROM presentation_sessions WHERE sid=$1' +
          (lock === 'share' ? ' FOR SHARE' : lock ? ' FOR UPDATE' : ''),
        [uuid(sid)]
      )
    ).rows[0]
    if (!s) throw new NotFoundException()
    return { ...s, actor: (await this.identity.viewer(c, req, sid, role, s.creator_id)).key }
  }
  async listOwned(c: PoolClient, owner: string, classId?: string): Promise<SessionItem[]> {
    return (
      await c.query(
        sessionSelect +
          ' WHERE s.creator_id=$1' +
          (classId ? ' AND s.class_id=$2' : '') +
          ' ORDER BY opened DESC,s.sid',
        classId ? [owner, uuid(classId)] : [owner]
      )
    ).rows
  }
  sessions(req: IncomingMessage) {
    return this.db.transaction(
      async (c) => this.listOwned(c, await this.identity.teacher(req, c)),
      true
    )
  }
  host(req: IncomingMessage, sid: string): Promise<HostReport> {
    return this.db.transaction(async (c) => {
      await this.principal(c, req, sid, 'presenter')
      return this.report(c, sid)
    }, true)
  }
  async report(c: PoolClient, sid: string): Promise<HostReport> {
    const session = (await c.query(sessionSelect + ' WHERE s.sid=$1', [sid])).rows[0] as SessionItem
    const room = (
      await c.query(
        `SELECT s.control_version,z.scene,z.online_at_end, ds.projected FROM presentation_sessions s
      LEFT JOIN quiz_room z USING(sid) LEFT JOIN discussion_settings ds USING(sid) WHERE s.sid=$1`,
        [sid]
      )
    ).rows[0]
    const people: QuizPerson[] = (
      await c.query(
        `SELECT r.member_id AS id,p.participant_id AS participant,r.name,r.student_code AS code FROM session_roster r
      LEFT JOIN session_participants p USING(sid,member_id) WHERE r.sid=$1 UNION ALL
      SELECT p.participant_id,p.participant_id,${guestDisplayNameSql},NULL FROM session_participants p WHERE p.sid=$1 AND p.member_id IS NULL ORDER BY name,id`,
        [sid]
      )
    ).rows
    const bonuses = (
      await c.query(
        `SELECT b.participant,b.points,b.awarded_at AS at,COALESCE(u.email,b.awarded_by) AS by
         FROM quiz_bonuses b LEFT JOIN users u ON u.user_id=b.awarded_by
         WHERE b.sid=$1 ORDER BY b.awarded_at,b.id`,
        [sid]
      )
    ).rows
    const sums = new Map<string, number>()
    for (const b of bonuses) sums.set(b.participant, (sums.get(b.participant) || 0) + b.points)
    const runs = (await c.query(runSelect + ' ORDER BY r.opened_at,r.run_id', [sid])).rows
    const rows = people.map((p) => empty(p, runs.length, sums.get(p.participant || '') || 0))
    const totals = new Map(rows.map((p) => [p.id, p]))
    const rounds: RoundReport[] = []
    const roster = people.filter((p) => p.code !== null).length,
      onlineNow = session.status === 'Active' ? online(sid) : room.online_at_end

    if (runs.length) {
      const runIds = runs.map((r) => r.id as string)
      const eids = [...new Set<string>(runs.map((r) => r.eid as string))]
      const questionsByEid = await editionsQuestionsMap(c, eids)
      const guestsByRun = new Map<string, Set<string>>()
      for (const row of (
        await c.query<{ run_id: string; participant: string }>(
          'SELECT run_id,participant FROM quiz_guest_eligibility WHERE run_id=ANY($1::uuid[])',
          [runIds]
        )
      ).rows) {
        let set = guestsByRun.get(row.run_id)
        if (!set) {
          set = new Set<string>()
          guestsByRun.set(row.run_id, set)
        }
        set.add(row.participant)
      }
      const entriesByRun = new Map<string, Map<string, any>>()
      for (const row of (
        await c.query(
          `SELECT e.run_id,e.participant,s.id,s.score,s.correct,s.elapsed_ms,s.accepted_at,a.answers
           FROM quiz_entries e LEFT JOIN quiz_submissions s USING(run_id,participant)
           LEFT JOIN LATERAL (SELECT jsonb_object_agg(question,choice) AS answers FROM quiz_answers WHERE submission=s.id) a ON s.id IS NOT NULL
           WHERE e.run_id=ANY($1::uuid[])`,
          [runIds]
        )
      ).rows) {
        let map = entriesByRun.get(row.run_id)
        if (!map) {
          map = new Map<string, any>()
          entriesByRun.set(row.run_id, map)
        }
        map.set(row.participant, row)
      }

      for (const [i, r] of runs.entries()) {
        const questions = questionsByEid.get(r.eid) ?? [],
          counts = questions.map((q) => q.options.map(() => 0)),
          guests = guestsByRun.get(r.id) ?? new Set<string>(),
          entries = entriesByRun.get(r.id) ?? new Map<string, any>()
        const eligible = people.filter(
          (p) => p.code !== null || (p.participant !== null && guests.has(p.participant))
        )
        const stats = {
          eligible: eligible.length,
          roster,
          online: r.state === 'Open' ? onlineNow : r.online_at_close,
          started: entries.size,
          submitted: 0,
          unsubmitted: eligible.length,
          right: 0,
          wrong: 0,
        }
        const roundRows = eligible.map((p) => {
          const sum = totals.get(p.id)!,
            row = empty(p, 0, sum.bonus),
            e = p.participant ? entries.get(p.participant) : undefined
          if (e) {
            row.entered = 1
            sum.entered++
          }
          if (!e?.id) {
            if (r.closer === 'deadline') row.status = 'Hết thời gian'
            return row
          }
          row.answers = questions.map((q, j) => {
            const choice = Number(e.answers[q.id])
            counts[j][choice]++
            return choice
          })
          Object.assign(row, {
            submitted: 1,
            score: e.score,
            right: e.correct,
            wrong: questions.length - e.correct,
            elapsedMs: Number(e.elapsed_ms),
            last: e.accepted_at.getTime(),
            receipt: e.id,
            status: 'Đã nộp',
          })
          stats.submitted++
          stats.unsubmitted--
          stats.right += row.right
          stats.wrong += row.wrong
          sum.submitted++
          sum.score += row.score
          sum.right += row.right
          sum.wrong += row.wrong
          sum.per[i] = row.score
          sum.elapsedMs = (sum.elapsedMs || 0) + row.elapsedMs!
          sum.last = Math.max(sum.last || 0, row.last!)
          sum.status = 'Đã nộp'
          return row
        })
        rounds.push({
          ...publicRound(r),
          questions,
          counts,
          rows: rankQuizRows(roundRows, false),
          stats,
        })
      }
    }

    return {
      session,
      controlVersion: room.control_version,
      roster,
      online: onlineNow,
      rounds,
      rows: rankQuizRows(rows, true),
      scene: room.projected ? 'question' : room.scene || 'slide',
      bonuses,
    }
  }
  guest(req: IncomingMessage, sid: string): Promise<GuestQuizzes> {
    return this.db.transaction(async (c) => {
      const s = await this.principal(c, req, sid, 'guest')
      const runs = (
        await c.query(
          runSelect +
            ` AND (EXISTS(SELECT 1 FROM session_participants p WHERE p.sid=r.sid AND p.participant_id=$2 AND p.member_id IS NOT NULL)
        OR EXISTS(SELECT 1 FROM quiz_guest_eligibility g WHERE g.run_id=r.run_id AND g.participant=$2)) ORDER BY r.opened_at,r.run_id`,
          [sid, s.actor]
        )
      ).rows
      const rounds: PersonalRound[] = []
      if (runs.length) {
        const runIds = runs.map((r) => r.id as string)
        const entriesByRun = new Map<string, any>(
          (
            await c.query(
              `SELECT e.run_id,s.id,s.accepted_at,s.score,a.answers
               FROM quiz_entries e LEFT JOIN quiz_submissions s USING(run_id,participant)
               LEFT JOIN LATERAL (SELECT jsonb_object_agg(question,choice) AS answers FROM quiz_answers WHERE submission=s.id) a ON s.id IS NOT NULL
               WHERE e.run_id=ANY($1::uuid[]) AND e.participant=$2`,
              [runIds, s.actor]
            )
          ).rows.map((row) => [row.run_id, row])
        )
        const neededEids = [
          ...new Set<string>(
            runs
              .filter((r) => {
                const e = entriesByRun.get(r.id)
                if (s.status === 'Ended' && !e) return false
                return r.state === 'Open' || !!(e?.id && r.personal && r.state === 'Published')
              })
              .map((r) => r.eid as string)
          ),
        ]
        const questionsByEid = await editionsQuestionsMap(c, neededEids)

        for (const r of runs) {
          const e = entriesByRun.get(r.id)
          if (s.status === 'Ended' && !e) continue
          const expose = !!(e?.id && r.personal && r.state === 'Published')
          const questions = r.state === 'Open' || expose ? (questionsByEid.get(r.eid) ?? []) : []
          const result: PersonalRound = {
            ...publicRound(r),
            eligible: true,
            started: !!e,
            receipt: e?.id ? { id: e.id, accepted: e.accepted_at } : null,
            questions: questions.map(({ id, stem, options }) => ({ id, stem, options })),
          }
          if (expose)
            result.result = {
              score: e.score,
              maximum: questions.reduce((n, q) => n + q.points, 0),
              answers: questions.map((q) => ({
                id: q.id,
                choice: e.answers[q.id],
                correct: q.correct!,
                explanation: q.explanation,
                points: q.points,
              })),
            }
          rounds.push(result)
        }
      }
      return {
        rounds,
        serverNow: (await c.query('SELECT clock_timestamp() t')).rows[0].t.toISOString(),
        ended: s.status === 'Ended',
      }
    }, true)
  }
  scene(req: IncomingMessage, sid: string): Promise<QuizScene> {
    return this.db.transaction(async (c) => {
      const s = await this.principal(c, req, sid, 'projector')
      if (s.status === 'Ended') return { kind: 'slide' }
      const message = (
        await c.query(
          'SELECT m.body FROM discussion_settings d JOIN discussion_messages m ON m.sid=d.sid AND m.message_id=d.projected WHERE d.sid=$1 AND NOT m.deleted',
          [sid]
        )
      ).rows[0]
      if (message) return { kind: 'question', text: message.body }
      const z = (await c.query('SELECT * FROM quiz_room WHERE sid=$1', [sid])).rows[0]
      if (!z || z.scene === 'slide') return { kind: 'slide' }
      if (z.scene === 'qr') {
        const code = (
          await c.query('SELECT join_code FROM presentation_sessions WHERE sid=$1', [sid])
        ).rows[0].join_code
        return {
          kind: 'qr',
          joinUrl: new URL('/join/?j=' + encodeURIComponent(code), classOrigin).href,
        }
      }
      const r = (await c.query(runSelect + ' AND r.run_id=$2', [sid, z.run_id])).rows[0]
      if (!r) return { kind: 'slide' }
      if (['invite', 'prompt'].includes(z.scene) && r.state !== 'Open') return { kind: 'slide' }
      if (z.scene === 'invite') return { kind: 'invite', title: r.title }
      const q = (await editionQuestions(c, r.eid))[z.question]
      if (z.scene === 'prompt') return { kind: 'prompt', title: q.stem, options: q.options }
      if (r.state === 'Open') return { kind: 'slide' }
      if (z.scene === 'answer')
        return {
          kind: 'answer',
          title: q.stem,
          text: q.options[q.correct!],
          explanation: q.explanation,
        }
      if (z.scene === 'chart') {
        const {
          rows: [tally],
        } = await c.query<{ total: number; counts: number[] }>(
          `SELECT count(*)::int AS total,
             ARRAY[
               count(*) FILTER (WHERE a.choice = 0)::int,
               count(*) FILTER (WHERE a.choice = 1)::int,
               count(*) FILTER (WHERE a.choice = 2)::int,
               count(*) FILTER (WHERE a.choice = 3)::int
             ] AS counts
           FROM quiz_submissions s
           LEFT JOIN quiz_answers a ON a.submission = s.id AND a.question = $2
           WHERE s.run_id = $1`,
          [r.id, q.id]
        )
        return {
          kind: 'chart',
          title: q.stem,
          options: q.options,
          counts: tally.counts.slice(0, q.options.length),
          total: tally.total,
        }
      }
      const { rows: submittedRows } = await c.query<{
        id: string
        name: string
        code: string | null
        score: number
        elapsed_ms: string
        accepted_at: Date
      }>(
        `SELECT COALESCE(p.member_id, p.participant_id)::text AS id,
                COALESCE(sr.name, ${guestDisplayNameSql}) AS name,
                sr.student_code AS code,
                s.score, s.elapsed_ms, s.accepted_at
         FROM quiz_submissions s
         JOIN session_participants p ON p.sid = s.sid AND p.participant_id = s.participant
         LEFT JOIN session_roster sr ON sr.sid = p.sid AND sr.member_id = p.member_id
         WHERE s.run_id = $1`,
        [r.id]
      )
      const ranked = rankQuizRows(
        submittedRows.map((row) => ({
          id: row.id,
          name: row.name,
          code: row.code,
          score: row.score,
          submitted: 1,
          elapsedMs: Number(row.elapsed_ms),
          last: row.accepted_at.getTime(),
        })),
        false
      )
      return {
        kind: 'top',
        title: r.title,
        leaders: ranked.slice(0, z.top_n).map((v) => {
          const first =
            v.code === null ? 'Guest' : v.name.trim().split(/\s+/).at(-1) || 'Người học'
          return {
            name:
              v.code === null
                ? v.name
                : (/^[\p{L}\p{M}-]+$/u.test(first) ? first : 'Người học') +
                  ' · ' +
                  v.id.slice(0, 4),
            score: v.score,
            elapsedMs: v.elapsedMs!,
          }
        }),
      }
    }, true)
  }
}
