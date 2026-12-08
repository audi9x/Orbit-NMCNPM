import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type { Decision, Fields, ImportRow, Member, Proposal } from '../../../shared/roster'
import { readRosterFile, RosterFileError, validCode } from './roster-file.cjs'
import { Database } from './database'
import { Identity } from './identity'
import { access, uuid } from './config'

const memberColumns = 'member_id AS id,student_code AS code,name,group_name AS "group",email,note'
function className(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > 120 ||
    /[\u0000-\u001f]/.test(value)
  )
    throw new BadRequestException('INVALID_CLASS_NAME')
  return value.trim().normalize('NFC')
}
function plan(rows: ImportRow[], issues: string[], members: Member[]): Proposal {
  const byCode = new Map(members.map((m) => [m.code, m])),
    counts = { add: 0, skip: 0, update: 0, error: 0 }
  const decisions = rows.map((r) => {
    const old = byCode.get(r.code)
    const before = old
      ? (Object.fromEntries(
          (Object.keys(r.given) as (keyof Fields)[]).map((k) => [k, old[k]])
        ) as Fields)
      : null
    const kind: Decision['kind'] = r.errors.length
      ? 'error'
      : !before
        ? 'add'
        : isDeepStrictEqual(before, r.given)
          ? 'skip'
          : 'update'
    counts[kind]++
    return { line: r.line, code: r.code, kind, before, after: r.given, errors: r.errors }
  })
  return { rows: decisions, issues, counts }
}
@Injectable()
export class Classes {
  constructor(
    private readonly db: Database,
    private readonly identity: Identity
  ) {}
  private async owned(
    c: PoolClient,
    req: IncomingMessage,
    id: string,
    mode: 'read' | 'write' | 'preview'
  ) {
    if (mode !== 'read') access(req, 'teacher', true)
    const owner = await this.identity.teacher(req, c)
    const found = await c.query(
      'SELECT class_id AS id,name FROM teaching_classes WHERE class_id=$1 AND owner_id=$2' +
        (mode === 'write' ? ' FOR UPDATE' : ''),
      [uuid(id), owner]
    )
    if (!found.rowCount) throw new NotFoundException()
    return found.rows[0]
  }
  async list(req: IncomingMessage) {
    const owner = await this.identity.teacher(req)
    return (
      await this.db.pool.query(
        `SELECT c.class_id AS id,c.name,
      (SELECT count(*)::int FROM class_members m WHERE m.class_id=c.class_id) AS "studentCount",
      (SELECT count(*)::int FROM presentation_sessions s WHERE s.class_id=c.class_id) AS "sessionCount"
      FROM teaching_classes c WHERE c.owner_id=$1 ORDER BY c.name,c.class_id`,
        [owner]
      )
    ).rows
  }
  async create(req: IncomingMessage, name: unknown) {
    access(req, 'teacher', true)
    const owner = await this.identity.teacher(req),
      id = randomUUID()
    const r = await this.db.pool.query(
      'INSERT INTO teaching_classes(class_id,owner_id,name) VALUES($1,$2,$3) RETURNING class_id AS id,name',
      [id, owner, className(name)]
    )
    return r.rows[0]
  }
  rename(req: IncomingMessage, id: string, name: unknown) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, 'write')
      return (
        await c.query(
          'UPDATE teaching_classes SET name=$2 WHERE class_id=$1 RETURNING class_id AS id,name',
          [id, className(name)]
        )
      ).rows[0]
    })
  }
  detail(req: IncomingMessage, id: string) {
    return this.db.transaction(async (c) => {
      const group = await this.owned(c, req, id, 'read')
      const list = await c.query(
        'SELECT ' + memberColumns + ' FROM class_members WHERE class_id=$1 ORDER BY student_code',
        [id]
      )
      return { ...group, members: list.rows }
    }, true)
  }
  private async proposal(c: PoolClient, id: string, rows: ImportRow[], issues: string[]) {
    const keys = rows.map((r) => r.code).filter(validCode)
    const list = await c.query(
      'SELECT ' +
        memberColumns +
        ' FROM class_members WHERE class_id=$1 AND student_code=ANY($2::text[])',
      [id, keys]
    )
    return plan(rows, issues, list.rows)
  }
  async preview(req: IncomingMessage, id: string, format: string, bytes: Buffer) {
    await this.db.transaction((c) => this.owned(c, req, id, 'preview'), true)
    let input: { rows: ImportRow[]; issues: string[] }
    try {
      input = await readRosterFile(bytes, format)
    } catch (e) {
      const msg =
        e instanceof RosterFileError
          ? e.message
          : 'Không đọc được tệp. Kiểm tra định dạng Excel hoặc CSV.'
      throw new BadRequestException(msg)
    }
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, 'write')
      const proposal = await this.proposal(c, id, input.rows, input.issues)
      if (proposal.issues.length || proposal.counts.error) return { id: null, ...proposal }
      const previewId = randomUUID()
      await c.query(
        'INSERT INTO roster_imports(import_id,class_id,input_rows,proposal) VALUES($1,$2,$3,$4)',
        [previewId, id, JSON.stringify(input.rows), JSON.stringify(proposal)]
      )
      return { id: previewId, ...proposal }
    })
  }
  confirm(req: IncomingMessage, id: string, previewId: string) {
    return this.db.transaction(async (c) => {
      await this.owned(c, req, id, 'write')
      const r = await c.query(
        'SELECT input_rows,proposal,confirmed_at FROM roster_imports WHERE class_id=$1 AND import_id=$2',
        [id, uuid(previewId)]
      )
      if (!r.rowCount) throw new NotFoundException()
      const stored = r.rows[0],
        prior: Proposal = stored.proposal
      if (stored.confirmed_at) return { counts: prior.counts }
      const reviewed = await this.proposal(c, id, stored.input_rows, [])
      if (!isDeepStrictEqual(prior, reviewed)) {
        const lines = reviewed.rows
          .filter((v, i) => !isDeepStrictEqual(v, prior.rows[i]))
          .map((v) => v.line)
        throw new ConflictException({ message: 'ROSTER_CHANGED', lines })
      }
      const add = reviewed.rows
        .filter((r) => r.kind === 'add')
        .map((r) => ({ id: randomUUID(), code: r.code, ...r.after }))
      const update = reviewed.rows
        .filter((r) => r.kind === 'update')
        .map((r) => ({ code: r.code, ...r.after }))
      if (add.length)
        await c.query(
          `INSERT INTO class_members(member_id,class_id,student_code,name,group_name,email,note)
        SELECT a.id,$1,a.code,a.name,COALESCE(a."group",''),COALESCE(a.email,''),COALESCE(a.note,'')
        FROM jsonb_to_recordset($2::jsonb) AS a(id uuid,code text,name text,"group" text,email text,note text)`,
          [id, JSON.stringify(add)]
        )
      if (update.length)
        await c.query(
          `UPDATE class_members m SET name=a.name,group_name=COALESCE(a."group",m.group_name),email=COALESCE(a.email,m.email),note=COALESCE(a.note,m.note)
        FROM jsonb_to_recordset($2::jsonb) AS a(code text,name text,"group" text,email text,note text)
        WHERE m.class_id=$1 AND m.student_code=a.code`,
          [id, JSON.stringify(update)]
        )
      await c.query('UPDATE roster_imports SET confirmed_at=now() WHERE import_id=$1', [previewId])
      return { counts: reviewed.counts }
    })
  }
}
