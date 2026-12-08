import {
  finishQuizSession,resetScene
} from './quiz-room'
import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { IncomingMessage } from 'node:http'
import type { PoolClient } from 'pg'
import type { Role, SlidePublic, Snapshot } from '@classroom/slides'
import { projectSlide } from '@classroom/slides'
import { access, classOrigin, hash, slideId, token, uuid } from './config'
import { Database } from './database'
import { Identity } from './identity'

interface SessionRow {
  class_id: string | null
  class_name: string | null
  sid: string
  rid: string
  creator_id: string
  presentation_title: string
  current_slide_id: string
  join_code: string
  status: 'Active' | 'Ended'
  qr_visible: boolean
  control_version: number
  presenter_rev: number
  guest_rev: number
  projector_rev: number
}
type Statement = {
  requestId?: unknown
  kind?: unknown
  expectedControlVersion?: unknown
  data?: Record<string, unknown>
}
export interface CommittedChange {
  sid: string
  kind: 'slide.changed' | 'qr.changed' | 'session.ended'
  slideId: string
  newlyPublishedIds: string[]
  visible: boolean
  controlVersion: number
  versions: Record<Role, number>
}
export interface SessionHeadRow {
  sid: string
  status: 'Active' | 'Ended'
  controlVersion: number
  presenter: number
  projector: number
  guest: number
}
const revOf = (s: SessionRow, r: Role) =>
  r === 'guest' ? s.guest_rev : r === 'projector' ? s.projector_rev : s.presenter_rev
const publicColumns =
  'schema_version AS "schemaVersion",slide_id AS "slideId",layout,title,elements,visual'
async function slide(c: PoolClient, rid: string, id: string): Promise<SlidePublic> {
  const { rows } = await c.query(
    'SELECT ' + publicColumns + ' FROM slides WHERE rid=$1 AND slide_id=$2',
    [rid, id]
  )
  if (!rows.length) throw new NotFoundException()
  return projectSlide(rows[0])
}
@Injectable()
export class Sessions {
  readonly changes = new EventEmitter()
  constructor(
    readonly db: Database,
    readonly identity: Identity
  ) {}
  async list(req: IncomingMessage) {
    const user = await this.identity.teacher(req)
    const {rows} = await this.db.pool.query(
        `SELECT p.presentation_id AS id,COALESCE(rev.title,p.title) AS title,
           CASE WHEN rev.title IS NULL THEN p.subject ELSE rev.subject END AS subject,
           CASE WHEN rev.title IS NULL THEN p.theme ELSE rev.theme END AS theme,p.updated_at AS "updatedAt", rev.status,
           (SELECT to_jsonb(cover) FROM (SELECT ${publicColumns} FROM slides WHERE rid=rev.rid
             ORDER BY position LIMIT 1) cover WHERE cover.visual ? 'objects') AS "designCover",
           (SELECT count(*)::int FROM slides WHERE rid=rev.rid) AS "slideCount",
           (ready.rid IS NOT NULL) AS "canPresent",ready.rid AS "sealedRid",ready.version_no AS "sealedVersion"
         FROM presentations p LEFT JOIN LATERAL (
           SELECT r.rid,r.status,r.title,r.subject,r.theme FROM deck_revisions r WHERE r.presentation_id=p.presentation_id
           ORDER BY (r.status='Working') DESC,r.version_no DESC LIMIT 1
         ) rev ON true LEFT JOIN LATERAL (
           SELECT r.rid,r.version_no FROM deck_revisions r WHERE r.presentation_id=p.presentation_id AND r.status='Sealed'
           ORDER BY r.version_no DESC LIMIT 1
         ) ready ON true WHERE p.owner_id=$1 ORDER BY p.updated_at DESC NULLS LAST,p.title`,
        [user]
      )
    return rows.map(({designCover,...deck}) => designCover ? {...deck, designCover:projectSlide(designCover)} : deck)
  }
  async preview(req: IncomingMessage, id: string) {
    const user = await this.identity.teacher(req)
    const result = await this.db.pool.query(
      `SELECT ${publicColumns} FROM slides WHERE rid=(
      SELECT r.rid FROM deck_revisions r JOIN presentations p USING(presentation_id)
      WHERE p.owner_id=$1 AND p.presentation_id=$2 ORDER BY (r.status='Working') DESC,r.version_no DESC LIMIT 1) ORDER BY position`,
      [user, id]
    )
    if (!result.rowCount) throw new NotFoundException()
    return result.rows.map(projectSlide)
  }
  async invitation(code: unknown) {
    if (typeof code !== 'string' || !code || code.length > 128) throw new NotFoundException()
    const { rows } = await this.db.pool.query(
      `SELECT COALESCE(r.title,p.title) AS title,
        CASE WHEN r.title IS NULL THEN p.theme ELSE r.theme END AS theme,
        CASE WHEN r.title IS NULL THEN p.subject ELSE r.subject END AS subject,s.class_name,s.allow_guests,
        EXISTS(SELECT 1 FROM session_roster m WHERE m.sid=s.sid AND length(m.student_code)<3) AS short_codes FROM presentation_sessions s
      JOIN deck_revisions r USING(rid) JOIN presentations p USING(presentation_id)
      WHERE s.join_code=$1 AND s.status='Active'`,
      [code]
    )
    if (!rows.length) throw new NotFoundException('INVALID_INVITE')
    const { class_name, allow_guests, short_codes, ...cover } = rows[0]
    return class_name
      ? {
          ...cover,
          roster: { className: class_name, allowGuests: allow_guests, shortCodes: short_codes },
        }
      : cover
  }
  async start(
    req: IncomingMessage,
    id: string,
    requestId: unknown,
    revision?: unknown,
    group?: unknown,
    guests?: unknown
  ) {
    const key = uuid(requestId)
    const classId = group == null ? null : uuid(group),
      allowGuests = guests === undefined ? true : guests
    if (typeof allowGuests !== 'boolean' || (!classId && !allowGuests))
      throw new BadRequestException('INVALID_JOIN_POLICY')
    let targetRid: string | null
    if (revision === undefined || revision === null) targetRid = null
    else if (
      typeof revision === 'string' &&
      revision.trim() &&
      revision.length <= 120 &&
      !revision.includes('\0')
    )
      targetRid = revision
    else throw new BadRequestException('INVALID_REVISION')
    return this.db.transaction(async (c) => {
      const owner = await this.identity.teacher(req, c)
      await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [owner + ':' + key])
      const prior = await c.query(
        'SELECT s.sid,s.rid,s.class_id,s.allow_guests,r.presentation_id FROM presentation_sessions s JOIN deck_revisions r USING(rid) WHERE creator_id=$1 AND start_request_id=$2',
        [owner, key]
      )
      if (prior.rowCount) {
        if (
          prior.rows[0].presentation_id !== id ||
          prior.rows[0].class_id !== classId ||
          prior.rows[0].allow_guests !== allowGuests ||
          (targetRid !== null && prior.rows[0].rid !== targetRid)
        )
          throw new ConflictException('IDEMPOTENCY_CONFLICT')
        return { sid: prior.rows[0].sid as string }
      }
      const { rows } = await c.query(
        `SELECT r.rid,l.slide_id FROM presentations p JOIN deck_revisions r USING(presentation_id)
        JOIN slides l USING(rid) WHERE p.owner_id=$1 AND p.presentation_id=$2 AND r.status='Sealed'
        AND ($3::text IS NULL OR r.rid=$3) ORDER BY r.version_no DESC,l.position LIMIT 1 FOR SHARE OF p`,
        [owner, id, targetRid]
      )
      if (!rows.length) {
        const unreviewed = await c.query<{ slide_id: string }>(
          `SELECT a.slide_id FROM presentations p JOIN deck_revisions r USING(presentation_id)
           JOIN ai_slide_reviews a USING(rid)
           WHERE p.owner_id=$1 AND p.presentation_id=$2 AND r.status='Working' AND a.approved_digest=''
           AND ($3::text IS NULL OR r.rid=$3) ORDER BY a.slide_id`,
          [owner, id, targetRid]
        )
        if (unreviewed.rowCount) {
          throw new ConflictException({
            message: 'AI_REVIEW_REQUIRED',
            code: 'AI_REVIEW_REQUIRED',
            aiPending: unreviewed.rows.map((x) => x.slide_id),
          })
        }
        throw new NotFoundException()
      }
      let className = null
      if (classId) {
        const group = await c.query(
          'SELECT name FROM teaching_classes WHERE class_id=$1 AND owner_id=$2 FOR SHARE',
          [classId, owner]
        )
        if (!group.rowCount) throw new NotFoundException()
        className = group.rows[0].name
      }
      const sid = randomUUID(),
        r = rows[0]
      await c.query(
        "INSERT INTO presentation_sessions(sid,rid,creator_id,start_request_id,join_code,status,current_slide_id,class_id,class_name,allow_guests) VALUES ($1,$2,$3,$4,$5,'Active',$6,$7,$8,$9)",
        [sid, r.rid, owner, key, token(), r.slide_id, classId, className, allowGuests]
      )
      if (classId)
        await c.query(
          'INSERT INTO session_roster(sid,member_id,student_code,name) SELECT $1,member_id,student_code,name FROM class_members WHERE class_id=$2',
          [sid, classId]
        )
      await c.query('INSERT INTO session_published_slides(sid,rid,slide_id) VALUES ($1,$2,$3)', [
        sid,
        r.rid,
        r.slide_id,
      ])
      return { sid }
    })
  }
  private async row(c: PoolClient, sid: string, lock: boolean|'share' = false): Promise<SessionRow> {
    const { rows } = await c.query(
      'SELECT s.*,COALESCE(r.title,p.title) AS presentation_title FROM presentation_sessions s JOIN deck_revisions r USING(rid) LEFT JOIN presentations p USING(presentation_id) WHERE s.sid=$1' +
        (lock === 'share' ? ' FOR SHARE OF s' : lock ? ' FOR UPDATE OF s' : ''),
      [uuid(sid)]
    )
    if (!rows.length) throw new NotFoundException()
    return rows[0]
  }
  async authorized(
    c: PoolClient,
    req: IncomingMessage,
    sid: string,
    role: Role,
    screen?: string,
    lockForInteraction = false
  ) {
    const s = await this.row(c, sid, lockForInteraction?'share':false)
    const actor = await this.identity.viewer(c, req, sid, role, s.creator_id, screen)
    if (s.status === 'Ended') throw new GoneException('SESSION_ENDED')
    return { ...s, actor }
  }
  async subscription(req: IncomingMessage, sid: string, role: Role, screen?: string) {
    return this.db.transaction(async (c) => {
      const s = await this.authorized(c, req, sid, role, screen)
      return {
        actor: s.actor.key,
        expiresAt: s.actor.expiresAt ?? null,
        tokenHash: s.actor.tokenHash,
        head: {
          sid,
          rev: revOf(s, role),
          ...(role === 'presenter' ? { controlVersion: s.control_version } : {}),
        },
      }
    }, true)
  }
  async head(req: IncomingMessage, sid: string, role: Role, screen?: string) {
    return (await this.subscription(req, sid, role, screen)).head
  }
  async headsBatch(sids: string[], tokenHashes: string[], grantIds: string[]) {
    const { rows } = await this.db.pool.query<{
      sessions: SessionHeadRow[]
      tokens: string[]
      grants: string[]
    }>(
      `SELECT
        COALESCE((SELECT jsonb_agg(jsonb_build_object(
          'sid', sid, 'status', status, 'controlVersion', control_version,
          'presenter', presenter_rev, 'projector', projector_rev, 'guest', guest_rev
        )) FROM presentation_sessions WHERE sid = ANY($1::uuid[])), '[]'::jsonb) AS sessions,
        COALESCE((SELECT array_agg(token_hash) FROM auth_sessions WHERE token_hash = ANY($2::text[]) AND expires_at > now()), '{}'::text[]) AS tokens,
        COALESCE((SELECT array_agg(grant_id::text) FROM projector_grants WHERE grant_id = ANY($3::uuid[]) AND expires_at > now()), '{}'::text[]) AS grants`,
      [sids, tokenHashes, grantIds]
    )
    return rows[0]
  }
  async snapshot(
    req: IncomingMessage,
    sid: string,
    role: Role,
    screen?: string
  ): Promise<Snapshot> {
    return this.db.transaction(async (c) => {
      const s = await this.authorized(c, req, sid, role, screen)
      const current = await slide(c, s.rid, s.current_slide_id)
      const view: Snapshot = {
        sid,
        status: 'Active',
        presentationTitle: s.presentation_title,
        rev: revOf(s, role),
        slide: current,
        currentSlideId: current.slideId,
      }
      if (role === 'guest') {
        if (s.class_id) {
          const { rows } = await c.query(
            `SELECT p.participant_id AS "participantId",r.student_code AS code,r.name
            FROM session_participants p JOIN session_roster r USING(sid,member_id)
            WHERE p.sid=$1 AND p.participant_id=$2`,
            [sid, s.actor.key]
          )
          if (rows[0]) view.self = { ...rows[0], className: s.class_name }
        }
        view.published = (
          await c.query(
            `SELECT l.slide_id AS "slideId",l.title,CASE WHEN l.schema_version=3 THEN l.position END AS position
          FROM session_published_slides p JOIN slides l
          ON l.rid=p.rid AND l.slide_id=p.slide_id WHERE p.sid=$1 ORDER BY l.position`,
            [sid]
          )
        ).rows.map(({ slideId, title, position }) =>
          position ? { slideId, title, position } : { slideId, title }
        )
      } else {
        view.qrVisible = s.qr_visible
        if (s.qr_visible || role === 'presenter')
          view.joinUrl = new URL('/join/?j=' + s.join_code, classOrigin).href
      }
      if (role === 'presenter') {
        if (s.class_name) view.className = s.class_name
        const { rows } = await c.query(
          'SELECT l.slide_id AS "slideId",l.title,coalesce(n.notes,l.notes) AS notes FROM slides l LEFT JOIN session_slide_notes n ON n.sid=$2 AND n.rid=l.rid AND n.slide_id=l.slide_id WHERE l.rid=$1 ORDER BY l.position',
          [s.rid,sid]
        )
        const i = rows.findIndex((x) => x.slideId === s.current_slide_id)
        view.outline = rows.map((x) => ({ slideId: x.slideId, title: x.title }))
        view.notes = rows[i].notes
        view.nextSlide = rows[i + 1] ? await slide(c, s.rid, rows[i + 1].slideId) : null
        view.controlVersion = s.control_version
      }
      return view
    }, true)
  }
  private async readable(c: PoolClient, req: IncomingMessage, sid: string, id: string, role: Role) {
    const cleanId = slideId(id)
    const s = await this.authorized(c, req, sid, role)
    if (role === 'projector' && cleanId !== s.current_slide_id) throw new NotFoundException()
    if (
      role === 'guest' &&
      !(
        await c.query('SELECT 1 FROM session_published_slides WHERE sid=$1 AND slide_id=$2', [
          sid,
          cleanId,
        ])
      ).rowCount
    )
      throw new NotFoundException()
    return slide(c, s.rid, cleanId)
  }
  async readSlide(req: IncomingMessage, sid: string, id: string, role: Role) {
    return this.db.transaction((c) => this.readable(c, req, sid, id, role), true)
  }
  async saveNotes(req:IncomingMessage,sid:string,id:string,notes:unknown) {
    access(req,'teacher',true)
    if(typeof notes!=='string' || notes.length>32000 || notes.includes('\0')) throw new BadRequestException('INVALID_NOTES')
    return this.db.transaction(async c=>{
      const session=await this.authorized(c,req,sid,'presenter',undefined,true)
      const saved=await c.query(`INSERT INTO session_slide_notes(sid,rid,slide_id,notes)
        SELECT $1,rid,slide_id,$4 FROM slides WHERE rid=$2 AND slide_id=$3
        ON CONFLICT(sid,slide_id) DO UPDATE SET notes=excluded.notes`,[sid,session.rid,slideId(id),notes])
      if(!saved.rowCount) throw new NotFoundException()
      return {saved:true}
    })
  }
  async readMedia(req: IncomingMessage, sid: string, id: string, role: Role, asset: string) {
    const assetUuid = uuid(asset).toLowerCase()
    return this.db.transaction(async (c) => {
      const s = await this.readable(c, req, sid, id, role)
      if (
        s.schemaVersion !== 3 ||
        !s.visual.objects.some((o) => o.type === 'image' && o.asset.toLowerCase() === assetUuid)
      )
        throw new NotFoundException()
      const { rows } = await c.query(
        `SELECT m.bytes,m.mime FROM presentation_media m JOIN deck_revisions r USING(presentation_id) JOIN presentation_sessions ps USING(rid) WHERE ps.sid=$1 AND m.asset_id=$2
         UNION ALL SELECT m.bytes,m.mime FROM historical_slide_media m JOIN historical_revision_media USING(asset_id) JOIN presentation_sessions USING(rid) WHERE sid=$1 AND asset_id=$2`,
        [sid, assetUuid]
      )
      if (!rows.length) throw new NotFoundException()
      return rows[0]
    }, true)
  }
  async command(req: IncomingMessage, sid: string, body: Statement) {
    const key = uuid(body?.requestId),
      kind = body.kind
    if (
      !Number.isSafeInteger(body.expectedControlVersion) ||
      !['slide.select', 'qr.set', 'session.end'].includes(String(kind))
    )
      throw new BadRequestException('INVALID_COMMAND')
    const value =
      kind === 'slide.select'
        ? slideId(body.data?.slideId)
        : kind === 'qr.set'
          ? body.data?.visible
          : null
    if (kind === 'qr.set' && typeof value !== 'boolean') throw new BadRequestException('INVALID_QR')
    const signature = hash(JSON.stringify([kind, value]))
    const result = await this.db.transaction(async (c) => {
      const s = await this.row(c, sid, true)
      await this.identity.viewer(c, req, sid, 'presenter', s.creator_id)
      const old = await c.query(
        'SELECT payload_hash,ack FROM command_receipts WHERE sid=$1 AND actor_key=$2 AND request_id=$3',
        [sid, s.creator_id, key]
      )
      if (old.rowCount) {
        if (old.rows[0].payload_hash !== signature)
          throw new ConflictException('IDEMPOTENCY_CONFLICT')
        return { ack: old.rows[0].ack, change: null }
      }
      if (s.status === 'Ended') throw new GoneException('SESSION_ENDED')
      if (s.control_version !== body.expectedControlVersion)
        throw new ConflictException({
          code: 'STALE_CONTROL_VERSION',
          controlVersion: s.control_version,
        })
      const changed =
        kind === 'session.end' ||
        (kind === 'slide.select' ? value !== s.current_slide_id : value !== s.qr_visible)
      let newlyPublished = false
      if (changed) {
        if(kind==='slide.select'||kind==='session.end')await resetScene(c,sid)
        if(kind==='session.end')await finishQuizSession(c,sid)
        if (kind === 'slide.select') {
          await slide(c, s.rid, String(value))
          const inserted = await c.query(
            'INSERT INTO session_published_slides(sid,rid,slide_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
            [sid, s.rid, value]
          )
          newlyPublished = inserted.rowCount === 1
        }
        await c.query(
          `UPDATE presentation_sessions SET current_slide_id=$2,qr_visible=$3,status=$4,control_version=control_version+1,
          presenter_rev=presenter_rev+1,projector_rev=projector_rev+1,guest_rev=guest_rev+$5 WHERE sid=$1`,
          [
            sid,
            kind === 'slide.select' ? value : s.current_slide_id,
            kind === 'qr.set' ? value : s.qr_visible,
            kind === 'session.end' ? 'Ended' : 'Active',
            kind === 'qr.set' ? 0 : 1,
          ]
        )
      }
      const ack = {
        ok: true,
        sid,
        requestId: key,
        controlVersion: s.control_version + Number(changed),
      }
      await c.query('INSERT INTO command_receipts VALUES ($1,$2,$3,$4,$5)', [
        sid,
        s.creator_id,
        key,
        signature,
        JSON.stringify(ack),
      ])
      const change: CommittedChange | null = changed
        ? {
            sid,
            kind:
              kind === 'slide.select'
                ? 'slide.changed'
                : kind === 'qr.set'
                  ? 'qr.changed'
                  : 'session.ended',
            slideId: kind === 'slide.select' ? String(value) : s.current_slide_id,
            newlyPublishedIds: newlyPublished ? [String(value)] : [],
            visible: kind === 'qr.set' ? Boolean(value) : s.qr_visible,
            controlVersion: s.control_version + 1,
            versions: {
              presenter: s.presenter_rev + 1,
              projector: s.projector_rev + 1,
              guest: s.guest_rev + Number(kind !== 'qr.set'),
            },
          }
        : null
      return { ack, change }
    })
    if (result.change) this.changes.emit('commit', result.change)
    return result.ack
  }
}
