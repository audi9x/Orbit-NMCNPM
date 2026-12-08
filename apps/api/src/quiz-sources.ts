import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
// Source slide IDs are stable across a fork. Approval is scoped to the reviewed revision.
export async function forkQuizDrafts(c: PoolClient, from: string, to: string, keepApproval = false) {
  const editions = await c.query(
    'SELECT e.* FROM quiz_definitions d JOIN quiz_editions e ON e.qid=d.qid AND e.version=d.head WHERE d.rid=$1',
    [from]
  )
  for (const original of editions.rows) {
    const id = randomUUID(),
      eid = randomUUID()
    await c.query('INSERT INTO quiz_definitions VALUES($1,$2,1)', [id, to])
    await c.query(
      `INSERT INTO quiz_editions(eid,qid,rid,version,title,seconds,approved,author,request_id,digest)
      VALUES($1,$2,$3,1,$4,$5,$9,$6,$7,$8)`,
      [
        eid,
        id,
        to,
        original.title,
        original.seconds,
        original.author,
        randomUUID(),
        'fork:' + original.eid,
        keepApproval && original.approved,
      ]
    )
    await c.query(
      'INSERT INTO quiz_questions SELECT $1,id,position,stem,explanation,points,correct FROM quiz_questions WHERE eid=$2',
      [eid, original.eid]
    )
    await c.query(
      'INSERT INTO quiz_options SELECT $1,question,choice,label FROM quiz_options WHERE eid=$2',
      [eid, original.eid]
    )
    await c.query(
      'INSERT INTO quiz_sources SELECT $1,question,$2,slide_id FROM quiz_sources WHERE eid=$3',
      [eid, to, original.eid]
    )
  }
}
type Source = { id: string; digest: string }
export async function quizSourceContent(c: PoolClient, rid: string): Promise<Source[]> {
  return (
    await c.query(
      `SELECT s.slide_id AS id,
         md5(jsonb_build_array(s.schema_version,s.layout,s.title,s.elements,s.visual-'number')::text) AS digest
       FROM slides s
       WHERE s.rid=$1 AND EXISTS(SELECT 1 FROM quiz_sources qs WHERE qs.rid=s.rid AND qs.slide_id=s.slide_id)`,
      [rid]
    )
  ).rows
}
export async function invalidateQuizSources(
  c: PoolClient,
  rid: string,
  prior: Source[]
): Promise<string[]> {
  if (!prior.length) return []
  const now = new Map((await quizSourceContent(c, rid)).map((s) => [s.id, s.digest]))
  const changed = prior.filter((s) => now.get(s.id) !== s.digest).map((s) => s.id)
  if (!changed.length) return []
  const revoked = await c.query<{ id: string }>(
    `UPDATE quiz_editions e SET approved=false FROM quiz_definitions d WHERE e.qid=d.qid AND e.version=d.head
    AND d.rid=$1 AND e.approved AND EXISTS(SELECT 1 FROM quiz_sources qs WHERE qs.eid=e.eid AND qs.slide_id=ANY($2::text[]))
    RETURNING d.qid AS id`,
    [rid, changed]
  )
  await c.query(
    'DELETE FROM quiz_sources qs WHERE qs.rid=$1 AND NOT EXISTS(SELECT 1 FROM slides s WHERE s.rid=qs.rid AND s.slide_id=qs.slide_id)',
    [rid]
  )
  return revoked.rows.map((r) => r.id)
}
