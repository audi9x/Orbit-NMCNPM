import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type { Role, ChatRole, DiscussionView, Interaction } from '@classroom/slides'
import { Sessions } from './session'
import { parseInteraction } from './discussion-command'
import { hash } from './config'
import { guestDisplayNameSql } from './identity'

export interface DiscussionChange {
  sid: string
  audience: 'room' | 'host' | string
  projection: boolean
}
type Actor = { host: boolean; member: string | null; key: string }
type Change = { audience: string; projection?: boolean; id?: string }
const label = `COALESCE(r.name,${guestDisplayNameSql})`
function forbidden(code = 'DISCUSSION_FORBIDDEN'): never {
  throw new ForbiddenException(code)
}
export function chatRole(role: unknown): ChatRole {
  if (role !== 'guest' && role !== 'presenter') return forbidden()
  return role
}
@Injectable()
export class Discussion {
  readonly changes = new EventEmitter()
  constructor(private readonly sessions: Sessions) {}
  private async actor(
    c: PoolClient,
    req: IncomingMessage,
    sid: string,
    role: Role,
    write = false
  ): Promise<Actor> {
    chatRole(role)
    const { actor } = await this.sessions.authorized(c, req, sid, role, undefined, write)
    return role === 'presenter'
      ? { host: true, member: null, key: 'presenter' }
      : { host: false, member: actor.key, key: 'guest:' + actor.key }
  }
  async read(req: IncomingMessage, sid: string, role: ChatRole): Promise<DiscussionView> {
    return this.sessions.db.transaction(async (c) => {
      const a = await this.actor(c, req, sid, role)
      const settings = await c.query(
        'SELECT locked,projected FROM discussion_settings WHERE sid=$1',
        [sid]
      )
      const messages = await c.query(
        `SELECT m.message_id AS id, CASE WHEN m.author_id IS NULL THEN 'Giảng viên' ELSE ${label} END AS name,
        (m.author_id IS NOT DISTINCT FROM $2::uuid) AS mine, m.private_to IS NOT NULL AS private, m.parent_id AS "parentId",
        m.body AS text,m.created_at AS at,m.pinned,COALESCE(rx.items,'{}'::jsonb) AS reactions FROM discussion_messages m
        LEFT JOIN session_participants p ON p.sid=m.sid AND p.participant_id=m.author_id
        LEFT JOIN session_roster r ON r.sid=p.sid AND r.member_id=p.member_id
        LEFT JOIN LATERAL (SELECT jsonb_object_agg(t.emoji,jsonb_build_object('count',t.n,'mine',t.mine)) items
          FROM (SELECT emoji,count(*)::int n,bool_or(actor=$4) mine FROM discussion_reactions
            WHERE sid=m.sid AND message_id=m.message_id GROUP BY emoji) t) rx ON true
        WHERE m.sid=$1 AND NOT m.deleted AND ($3 OR m.private_to IS NULL OR m.private_to=$2::uuid)
        ORDER BY m.pinned DESC,m.position`,
        [sid, a.member, a.host, a.key]
      )
      const view: DiscussionView = {
        locked: settings.rows[0]?.locked ?? false,
        muted: false,
        messages: messages.rows,
      }
      if (a.host) {
        view.members = (
          await c.query(
            `SELECT p.participant_id AS id,${label} AS name, u.participant_id IS NOT NULL AS muted
          FROM session_participants p LEFT JOIN session_roster r USING(sid,member_id) LEFT JOIN discussion_mutes u USING(sid,participant_id)
          WHERE p.sid=$1 ORDER BY name,p.participant_id`,
            [sid]
          )
        ).rows
        view.projected = settings.rows[0]?.projected ?? null
        view.quick = Object.create(null)
        const totals = await c.query(
          'SELECT slide_id,emoji,total FROM discussion_quick WHERE sid=$1',
          [sid]
        )
        for (const row of totals.rows)
          (view.quick![row.slide_id] ??= Object.create(null))[row.emoji] = row.total
      } else {
        view.memberCount=(await c.query('SELECT count(*)::int AS n FROM session_participants WHERE sid=$1',[sid])).rows[0].n
        view.muted = !!(
          await c.query('SELECT 1 FROM discussion_mutes WHERE sid=$1 AND participant_id=$2', [
            sid,
            a.member,
          ])
        ).rowCount
      }
      return view
    }, true)
  }
  projection(req: IncomingMessage, sid: string) {
    return this.sessions.db.transaction(async (c) => {
      await this.sessions.authorized(c, req, sid, 'projector')
      const result = await c.query(
        'SELECT m.body AS text FROM discussion_settings s JOIN discussion_messages m ON m.sid=s.sid AND m.message_id=s.projected WHERE s.sid=$1 AND NOT m.deleted',
        [sid]
      )
      return { text: result.rows[0]?.text ?? null }
    }, true)
  }
  async command(req: IncomingMessage, sid: string, role: ChatRole, input: unknown) {
    const { requestId, command } = parseInteraction(input)
    const digest = hash(JSON.stringify(command))
    const result = await this.sessions.db.transaction(async (c) => {
      const a = await this.actor(c, req, sid, role, true)
      // Serialize interactions in this room, independently of the slide command version.
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,51))', [sid])
      const old = await c.query(
        'SELECT digest,ack FROM discussion_receipts WHERE sid=$1 AND actor=$2 AND request_id=$3',
        [sid, a.key, requestId]
      )
      if (old.rowCount) {
        if (old.rows[0].digest !== digest) throw new ConflictException('IDEMPOTENCY_CONFLICT')
        return { ack: old.rows[0].ack }
      }
      const change = await this.apply(c, sid, a, command)
      const ack = change.id ? { id: change.id } : { ok: true }
      await c.query(
        'INSERT INTO discussion_receipts(sid,actor,request_id,kind,digest,ack) VALUES($1,$2,$3,$4,$5,$6)',
        [sid, a.key, requestId, command.kind, digest, ack]
      )
      return { ack, change }
    })
    if (result.change)
      this.changes.emit('commit', {
        sid,
        audience: result.change.audience,
        projection: !!result.change.projection,
      } satisfies DiscussionChange)
    return result.ack
  }
  private async allowedToSend(c: PoolClient, sid: string, a: Actor, room: boolean) {
    if (a.host) return
    const {
      rows: [flags],
    } = await c.query(
      `SELECT EXISTS(SELECT 1 FROM discussion_mutes WHERE sid=$1 AND participant_id=$2) AS muted,
      EXISTS(SELECT 1 FROM discussion_settings WHERE sid=$1 AND locked) AS locked`,
      [sid, a.member]
    )
    if (flags.muted) forbidden('CHAT_MUTED')
    if (room && flags.locked) forbidden('CHAT_LOCKED')
  }
  private async limit(
    c: PoolClient,
    sid: string,
    a: Actor,
    kinds: string[],
    seconds: number,
    max: number
  ) {
    const {
      rows: [window],
    } = await c.query(
      `SELECT count(*)::int n,
      ceil(extract(epoch from min(created_at) + make_interval(secs=>$4) - statement_timestamp()))::int AS wait
      FROM discussion_receipts WHERE sid=$1 AND actor=$2 AND kind=ANY($3::text[])
      AND created_at>statement_timestamp()-make_interval(secs=>$4)`,
      [sid, a.key, kinds, seconds]
    )
    if (window.n >= max)
      throw new HttpException(
        { code: 'CHAT_RATE_LIMIT', retryAfterSeconds: Math.max(1, window.wait) },
        429
      )
  }
  private async published(c: PoolClient, sid: string, id: string) {
    if (
      !(
        await c.query('SELECT 1 FROM session_published_slides WHERE sid=$1 AND slide_id=$2', [
          sid,
          id,
        ])
      ).rowCount
    )
      throw new NotFoundException()
  }
  private async apply(c: PoolClient, sid: string, a: Actor, cmd: Interaction): Promise<Change> {
    switch (cmd.kind) {
      case 'lock':
      case 'unproject': {
        if (!a.host) forbidden()
        if (cmd.kind === 'lock') {
          await c.query(
            'INSERT INTO discussion_settings(sid,locked) VALUES($1,$2) ON CONFLICT(sid) DO UPDATE SET locked=excluded.locked',
            [sid, cmd.on]
          )
          return { audience: 'room' }
        }
        await c.query('UPDATE discussion_settings SET projected=NULL WHERE sid=$1', [sid])
        return { audience: 'host', projection: true }
      }
      case 'mute': {
        if (!a.host) forbidden()
        if (
          !(
            await c.query('SELECT 1 FROM session_participants WHERE sid=$1 AND participant_id=$2', [
              sid,
              cmd.id,
            ])
          ).rowCount
        )
          throw new NotFoundException()
        if (cmd.on)
          await c.query('INSERT INTO discussion_mutes VALUES($1,$2) ON CONFLICT DO NOTHING', [
            sid,
            cmd.id,
          ])
        else
          await c.query('DELETE FROM discussion_mutes WHERE sid=$1 AND participant_id=$2', [
            sid,
            cmd.id,
          ])
        return { audience: cmd.id }
      }
      case 'quick': {
        if (a.host) forbidden()
        await this.allowedToSend(c, sid, a, false)
        await this.published(c, sid, cmd.slideId)
        await this.limit(c, sid, a, ['quick'], 2, 1)
        await c.query(
          'INSERT INTO discussion_quick VALUES($1,$2,$3,1) ON CONFLICT(sid,slide_id,emoji) DO UPDATE SET total=discussion_quick.total+1',
          [sid, cmd.slideId, cmd.emoji]
        )
        return { audience: 'host' }
      }
      case 'ask':
      case 'post': {
        if (cmd.kind === 'ask' && a.host) forbidden()
        const room = cmd.kind === 'post'
        await this.allowedToSend(c, sid, a, room)
        if (cmd.kind === 'ask') await this.published(c, sid, cmd.slideId)
        await this.limit(c, sid, a, room ? ['post', 'reply'] : ['ask'], 60, room ? 20 : 5)
        const id = randomUUID(),
          privateTo = room ? null : a.member
        await c.query(
          'INSERT INTO discussion_messages(sid,message_id,author_id,private_to,slide_id,body) VALUES($1,$2,$3,$4,$5,$6)',
          [sid, id, a.member, privateTo, cmd.kind === 'ask' ? cmd.slideId : null, cmd.text]
        )
        return { id, audience: privateTo ?? 'room' }
      }
    }
    const found = await c.query(
      'SELECT author_id,private_to,parent_id FROM discussion_messages WHERE sid=$1 AND message_id=$2 AND NOT deleted AND ($3 OR private_to IS NULL OR private_to=$4::uuid)',
      [sid, cmd.id, a.host, a.member]
    )
    if (!found.rowCount) throw new NotFoundException()
    const m = found.rows[0],
      audience = m.private_to ?? 'room'
    switch (cmd.kind) {
      case 'reply': {
        if (!a.host) forbidden()
        if (!m.private_to || m.parent_id) throw new BadRequestException('INVALID_QUESTION')
        await this.limit(c, sid, a, ['post', 'reply'], 60, 20)
        const id = randomUUID()
        await c.query(
          'INSERT INTO discussion_messages(sid,message_id,parent_id,private_to,body) VALUES($1,$2,$3,$4,$5)',
          [sid, id, cmd.id, m.private_to, cmd.text]
        )
        return { audience, id }
      }
      case 'react': {
        await this.allowedToSend(c, sid, a, !m.private_to)
        await this.limit(c, sid, a, ['react'], 60, 60)
        if (cmd.on)
          await c.query(
            'INSERT INTO discussion_reactions VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',
            [sid, cmd.id, a.key, cmd.emoji]
          )
        else
          await c.query(
            'DELETE FROM discussion_reactions WHERE sid=$1 AND message_id=$2 AND actor=$3 AND emoji=$4',
            [sid, cmd.id, a.key, cmd.emoji]
          )
        return { audience }
      }
      case 'delete': {
        if (!a.host && m.author_id !== a.member) forbidden()
        await c.query(
          "UPDATE discussion_messages SET body='',deleted=true,pinned=false WHERE sid=$1 AND (message_id=$2 OR parent_id=$2)",
          [sid, cmd.id]
        )
        const cleared = await c.query(
          'UPDATE discussion_settings SET projected=NULL WHERE sid=$1 AND projected=$2',
          [sid, cmd.id]
        )
        return { audience, projection: !!cleared.rowCount }
      }
      case 'pin': {
        if (!a.host || m.private_to) forbidden()
        await c.query('UPDATE discussion_messages SET pinned=$3 WHERE sid=$1 AND message_id=$2', [
          sid,
          cmd.id,
          cmd.on,
        ])
        return { audience }
      }
      case 'project': {
        if (!a.host) forbidden()
        if (!m.private_to || m.parent_id) throw new BadRequestException('INVALID_QUESTION')
        await c.query("UPDATE quiz_room SET scene='slide',run_id=NULL WHERE sid=$1 AND scene<>'slide'",[sid])
        await c.query(
          'INSERT INTO discussion_settings(sid,projected) VALUES($1,$2) ON CONFLICT(sid) DO UPDATE SET projected=excluded.projected',
          [sid, cmd.id]
        )
        return { audience: 'host', projection: true }
      }
    }
  }
}
