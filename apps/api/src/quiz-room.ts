import type { PoolClient } from 'pg'
import { EventEmitter } from 'node:events'
export const quizEvents = new EventEmitter()
const presence = new Map<string, Map<string, number>>()
export function online(sid: string) {
  return presence.get(sid)?.size ?? 0
}
export function attendance(sid: string, actor: string, delta: 1 | -1) {
  const people = presence.get(sid) ?? new Map<string, number>(),
    before = people.size
  const count = (people.get(actor) || 0) + delta
  if (count > 0) people.set(actor, count)
  else people.delete(actor)
  if (people.size) presence.set(sid, people)
  else presence.delete(sid)
  if (before !== people.size) quizEvents.emit('change', { sid, audience: 'host' })
}
export async function resetScene(c: PoolClient, sid: string) {
  await c.query("UPDATE quiz_room SET scene='slide',run_id=NULL WHERE sid=$1 AND scene<>'slide'", [
    sid,
  ])
  await c.query(
    'UPDATE discussion_settings SET projected=NULL WHERE sid=$1 AND projected IS NOT NULL',
    [sid]
  )
}
export async function finishQuizSession(c: PoolClient, sid: string) {
  await c.query(
    `UPDATE quiz_runs SET state='Closed',closed_at=least(coalesce(deadline,clock_timestamp()),clock_timestamp()),
    closer=CASE WHEN deadline<=clock_timestamp() THEN 'deadline' ELSE 'end' END,online_at_close=$2 WHERE sid=$1 AND state='Open'`,
    [sid, online(sid)]
  )
  await c.query(
    `INSERT INTO quiz_room(sid,ended_at,online_at_end) VALUES($1,clock_timestamp(),$2) ON CONFLICT(sid)
    DO UPDATE SET ended_at=excluded.ended_at,online_at_end=excluded.online_at_end`,
    [sid, online(sid)]
  )
}
export async function admitQuizGuest(c: PoolClient, sid: string, participant: string) {
  await c.query(
    `INSERT INTO quiz_guest_eligibility(sid,run_id,participant)
    SELECT sid,run_id,$2 FROM quiz_runs WHERE sid=$1 AND state='Open' AND (deadline IS NULL OR deadline>clock_timestamp())
    ON CONFLICT DO NOTHING`,
    [sid, participant]
  )
}
