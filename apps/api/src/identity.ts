import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type { Role } from '@classroom/slides'
import { access, bearer, cookie, hash, token, uuid } from './config'
import { Database } from './database'
import { verifyPassword } from './password.cjs'
import { validCode } from './roster-file.cjs'
import {admitQuizGuest} from './quiz-room'

// Display only. Permissions and report joins always use the actual participant key.
export const guestDisplayNameSql =
  "('Guest ' || COALESCE(p.guest_number::text,to_char(abs(hashtextextended(p.participant_id::text, 0)::numeric) % 10000000, 'FM0000000')))"

export interface Viewer {
  role: Role
  key: string
  expiresAt?: number | null
  tokenHash?: string
}
@Injectable()
export class Identity {
  readonly revocations = new EventEmitter()
  constructor(private readonly db: Database) {}
  private accountEnabled(userId: string) {
    // A DEV backup can contain the demo owner and unexpired login sessions.
    return (
      userId !== 'demo-owner' ||
      process.env.NODE_ENV === 'development' ||
      process.env.NODE_ENV === 'test'
    )
  }
  async login(email: unknown, password: unknown) {
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      email.length > 254 ||
      password.length > 512
    )
      throw new BadRequestException()
    const { rows } = await this.db.pool.query(
      'SELECT user_id,password_hash FROM users WHERE email=$1',
      [email.trim().toLowerCase()]
    )
    if (
      !(await verifyPassword(password, rows[0]?.password_hash)) ||
      !this.accountEnabled(rows[0].user_id)
    )
      throw new UnauthorizedException('INVALID_LOGIN')
    const raw = token()
    await this.db.pool.query("INSERT INTO auth_sessions VALUES ($1,$2,now()+interval '8 hours')", [
      hash(raw),
      rows[0].user_id,
    ])
    return raw
  }
  private async teacherSession(req: IncomingMessage, c: Pick<PoolClient, 'query'> = this.db.pool) {
    access(req, 'teacher')
    const raw = cookie(req, 'presenter')
    if (!raw) throw new UnauthorizedException('LOGIN_REQUIRED')
    const tokenHash = hash(raw)
    const { rows } = await c.query(
      'SELECT user_id,expires_at FROM auth_sessions WHERE token_hash=$1 AND expires_at>now()',
      [tokenHash]
    )
    if (!rows.length || !this.accountEnabled(rows[0].user_id))
      throw new UnauthorizedException('LOGIN_REQUIRED')
    return {
      userId: rows[0].user_id as string,
      expiresAt: (rows[0].expires_at as Date).getTime(),
      tokenHash,
    }
  }
  async teacher(req: IncomingMessage, c: Pick<PoolClient, 'query'> = this.db.pool) {
    return (await this.teacherSession(req, c)).userId
  }
  async revoke(tokenHash: string) {
    await this.db.pool.query('DELETE FROM auth_sessions WHERE token_hash=$1', [tokenHash])
    this.revocations.emit('revoke', tokenHash)
  }
  private async invited(c: PoolClient, code: unknown, lock = false) {
    if (typeof code !== 'string' || !code.length || code.length > 100)
      throw new BadRequestException('INVALID_INVITE')
    const { rows } = await c.query(
      'SELECT sid,status,class_id,allow_guests FROM presentation_sessions WHERE join_code=$1' +
        (lock ? ' FOR UPDATE' : ''),
      [code]
    )
    if (!rows.length) throw new NotFoundException('INVALID_INVITE')
    if (rows[0].status !== 'Active') throw new GoneException('SESSION_ENDED')
    return rows[0]
  }
  lookup(code: unknown, prefix: unknown, exactOnly: unknown) {
    return this.db.transaction(async (c) => {
      const s = await this.invited(c, code)
      if (!s.class_id) throw new ForbiddenException('ROSTER_UNAVAILABLE')
      if (typeof prefix !== 'string' || prefix.length > 32 || typeof exactOnly !== 'boolean')
        throw new BadRequestException('INVALID_STUDENT_CODE')
      const clean = prefix.trim()
      if (!validCode(clean) || (!exactOnly && clean.length < 3)) return []
      const predicate = exactOnly
        ? 'UPPER(student_code)=UPPER($2)'
        : 'strpos(UPPER(student_code),UPPER($2))>0'
      return (
        await c.query(
          'SELECT student_code AS id,name FROM session_roster WHERE sid=$1 AND ' +
            predicate +
            ' ORDER BY (student_code=$2) DESC,(UPPER(student_code)=UPPER($2)) DESC,(strpos(student_code,$2)=1) DESC,(strpos(UPPER(student_code),UPPER($2))=1) DESC,student_code LIMIT 6',
          [s.sid, clean]
        )
      ).rows
    }, true)
  }
  async join(
    req: IncomingMessage,
    body: { code?: unknown; mode?: unknown; studentCode?: unknown }
  ) {
    if (
      !body ||
      typeof body !== 'object' ||
      Object.keys(body).some((k) => !['code', 'mode', 'studentCode'].includes(k))
    )
      throw new BadRequestException('INVALID_IDENTITY')
    const mode = body.mode === undefined ? 'guest' : body.mode
    const studentCode =
      typeof body.studentCode === 'string' ? body.studentCode.trim() : body.studentCode
    if (
      (mode !== 'guest' && mode !== 'student') ||
      (mode === 'student' ? !validCode(studentCode) : body.studentCode !== undefined)
    )
      throw new BadRequestException('INVALID_IDENTITY')
    return this.db.transaction(async (c) => {
      const s = await this.invited(c, body.code, true),
        sid: string = s.sid
      if (mode === 'guest' && !s.allow_guests) throw new ForbiddenException('GUEST_DISABLED')
      if (mode === 'student' && !s.class_id) throw new ForbiddenException('ROSTER_UNAVAILABLE')
      const scoped = 'orbit_student_' + sid,
        guest = cookie(req, 'guest'),
        proof = cookie(req, scoped)
      const digest = (raw: string) => hash(sid + ':' + raw)
      let memberId: string | null = null
      if (mode === 'student') {
        const member = await c.query(
          `SELECT member_id, student_code FROM session_roster
           WHERE sid=$1 AND UPPER(student_code)=UPPER($2)
           ORDER BY (student_code=$2) DESC, student_code LIMIT 2`,
          [sid, studentCode]
        )
        const first = member.rows[0]
        if (!first || (first.student_code !== studentCode && member.rows.length > 1))
          throw new NotFoundException('STUDENT_NOT_FOUND')
        memberId = first.member_id
      }
      const known = await c.query(
        'SELECT member_id,guest_key_hash FROM session_participants WHERE sid=$1 AND guest_key_hash=ANY($2::text[])',
        [sid, [guest, proof].filter(Boolean).map(digest)]
      )
      const cookieName = mode === 'guest' ? 'guest' : scoped
      for (const p of known.rows) {
        const existing = mode === 'guest' ? guest : proof
        if (p.member_id === memberId && existing && p.guest_key_hash === digest(existing))
          return { sid, raw: existing, cookieName }
        throw new ConflictException('IDENTITY_MISMATCH')
      }
      const raw = mode === 'guest' && /^[\w-]{43}$/.test(guest) ? guest : token()
      const newParticipant = randomUUID()
      const inserted = await c.query(
        'INSERT INTO session_participants(sid,participant_id,guest_key_hash,member_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING participant_id',
        [sid, newParticipant, digest(raw), memberId]
      )
      if (!inserted.rowCount && mode === 'student') throw new ConflictException('STUDENT_CLAIMED')
      if (inserted.rowCount && mode === 'guest') {
        await c.query(`WITH counter AS (
          UPDATE presentation_sessions SET last_guest_number=last_guest_number+1 WHERE sid=$1 RETURNING last_guest_number
        ) UPDATE session_participants SET guest_number=counter.last_guest_number FROM counter
          WHERE sid=$1 AND participant_id=$2`, [sid,newParticipant])
        await admitQuizGuest(c,sid,newParticipant)
      }
      return { sid, raw, cookieName }
    })
  }
  async exchange(ticket: unknown) {
    if (typeof ticket !== 'string' || !ticket.trim() || ticket.length > 100)
      throw new BadRequestException()
    const raw = token()
    const { rows } = await this.db.pool.query(
      `UPDATE projector_grants g SET token_hash=$2,redeemed_at=now()
      FROM presentation_sessions s WHERE g.sid=s.sid AND g.ticket_hash=$1 AND g.redeemed_at IS NULL
      AND g.ticket_expires_at>now() AND s.status='Active' RETURNING g.sid`,
      [hash(ticket), hash(raw)]
    )
    if (!rows.length) throw new UnauthorizedException('INVALID_TICKET')
    return { sid: rows[0].sid, token: raw }
  }
  async viewer(
    c: PoolClient,
    req: IncomingMessage,
    sid: string,
    role: Role,
    owner: string,
    screenToken?: unknown
  ): Promise<Viewer> {
    if (role === 'presenter') {
      const session = await this.teacherSession(req, c)
      if (session.userId !== owner) throw new NotFoundException()
      return {
        role,
        key: session.userId,
        expiresAt: session.expiresAt,
        tokenHash: session.tokenHash,
      }
    }
    access(req, 'class')
    if (role === 'guest') {
      const proofs = [cookie(req, 'orbit_student_' + sid), cookie(req, 'guest')].filter(Boolean)
      if (!proofs.length) throw new UnauthorizedException()
      const { rows } = await c.query(
        'SELECT participant_id AS key FROM session_participants WHERE sid=$1 AND guest_key_hash=ANY($2::text[]) ORDER BY (member_id IS NOT NULL) DESC LIMIT 1',
        [sid, proofs.map((raw) => hash(sid + ':' + raw))]
      )
      if (rows.length) return { role, key: rows[0].key, expiresAt: null }
    } else if (role === 'projector') {
      const rawToken =
        typeof screenToken === 'string'
          ? screenToken
          : screenToken === undefined
            ? bearer(req)
            : ''
      if (!/^[A-Za-z0-9_-]{43}$/.test(rawToken)) throw new UnauthorizedException()
      const { rows } = await c.query(
        'SELECT grant_id AS key,expires_at FROM projector_grants WHERE sid=$1 AND token_hash=$2 AND expires_at>now()',
        [sid, hash(rawToken)]
      )
      if (rows.length)
        return { role, key: rows[0].key, expiresAt: (rows[0].expires_at as Date).getTime() }
    } else throw new ForbiddenException()
    throw new NotFoundException()
  }
  async ticket(req: IncomingMessage, sid: string) {
    return this.db.transaction(async (c) => {
      const user = await this.teacher(req, c)
      const { rows } = await c.query(
        'SELECT status FROM presentation_sessions WHERE sid=$1 AND creator_id=$2 FOR SHARE',
        [uuid(sid), user]
      )
      if (!rows.length) throw new NotFoundException()
      if (rows[0].status === 'Ended') throw new GoneException()
      const raw = token()
      await c.query(
        "INSERT INTO projector_grants(grant_id,sid,ticket_hash,ticket_expires_at,expires_at) VALUES ($1,$2,$3,now()+interval '2 minutes',now()+interval '8 hours')",
        [randomUUID(), sid, hash(raw)]
      )
      return raw
    })
  }
}
