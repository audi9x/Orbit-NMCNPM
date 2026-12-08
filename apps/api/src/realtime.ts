import { HttpException, UnauthorizedException } from '@nestjs/common'
import type { Server as HttpServer } from 'node:http'
import { Server, Socket } from 'socket.io'
import { classOrigin, teacherOrigin } from './config'
import { asRole } from './http'
import type { Role } from '@classroom/slides'
import { Sessions, type CommittedChange, type SessionHeadRow } from './session'
import { Discussion, type DiscussionChange } from './discussion'
import { QuizLive, type QuizChangeEvent } from './quiz-live'
import { attendance, quizEvents } from './quiz-room'

interface Subscription {
  sid: string
  role: Role
  screen?: string
  rev: number
  actor: string
  expiresAt: number | null
  tokenHash?: string
  expiryTimer?: NodeJS.Timeout
}

const roles: Role[] = ['presenter', 'projector', 'guest']
const room = (sid: string, role: Role) => 'session:' + sid + ':' + role
const MAX_TIMEOUT_MS = 2147483647
type Reply = (data: unknown) => void

export function realtime(
  server: HttpServer,
  sessions: Sessions,
  discussion: Discussion,
  quiz: QuizLive
) {
  const io = new Server(server, {
    maxHttpBufferSize: 16384,
    allowRequest: (req, done) => {
      const host = req.headers.host?.toLowerCase()
      const target = [teacherOrigin, classOrigin].find((x) => x.host.toLowerCase() === host)
      done(null, !!target && (!req.headers.origin || req.headers.origin === target.origin))
    },
  })
  const subscriptions = new Map<Socket, Subscription>()

  function leave(socket: Socket) {
    const previous = subscriptions.get(socket)
    if (!previous) return
    subscriptions.delete(socket)
    if (previous.expiryTimer) clearTimeout(previous.expiryTimer)
    if (previous.role === 'guest') attendance(previous.sid, previous.actor, -1)
  }

  function evictUnauthorized(socket: Socket, sub: Subscription) {
    if (subscriptions.get(socket) !== sub) return
    leave(socket)
    socket.emit('view.unavailable', { ok: false, status: 401, error: 'LOGIN_REQUIRED' })
    socket.disconnect(true)
  }

  function evictEnded(socket: Socket, sub: Subscription) {
    if (subscriptions.get(socket) !== sub) return
    leave(socket)
    socket.emit('session.ended', { sid: sub.sid })
    socket.disconnect(true)
  }

  function onRevoke(tokenHash: string) {
    for (const [socket, sub] of subscriptions) {
      if (sub.tokenHash === tokenHash) evictUnauthorized(socket, sub)
    }
  }
  sessions.identity.revocations.on('revoke', onRevoke)

  function quizChanged(event: QuizChangeEvent) {
    for (const [socket, sub] of subscriptions) {
      if (sub.sid !== event.sid) continue
      if (sub.role === 'projector') {
        if (event.screen) socket.emit('projection.changed', { sid: event.sid })
        continue
      }
      if (sub.role === 'presenter' && event.presenterRev !== undefined) {
        sub.rev = Math.max(sub.rev, event.presenterRev)
        socket.emit('view.head', {
          sid: event.sid,
          rev: sub.rev,
          ...(event.controlVersion !== undefined ? { controlVersion: event.controlVersion } : {}),
        })
      }
      if (sub.role === 'presenter' || event.audience === 'all' || event.audience === sub.actor) {
        socket.emit('quiz.changed', { sid: event.sid })
      }
      if (sub.role === 'presenter' && event.screen) {
        socket.emit('discussion.changed', { sid: event.sid })
      }
    }
  }
  quizEvents.on('change', quizChanged)

  function failure(error: unknown, context: string) {
    if (error instanceof HttpException) {
      return { ok: false, status: error.getStatus(), error: error.getResponse() }
    }
    console.error('[realtime.' + context + ']', error instanceof Error ? error.message : 'server_error')
    return { ok: false, status: 500, error: 'SERVER_ERROR' }
  }

  function headFor(row: SessionHeadRow, role: Role) {
    const rev =
      role === 'guest' ? row.guest : role === 'projector' ? row.projector : row.presenter
    return {
      sid: row.sid,
      rev,
      ...(role === 'presenter' ? { controlVersion: row.controlVersion } : {}),
    }
  }

  const committed = (event: CommittedChange) => {
    quizChanged({
      sid: event.sid,
      audience: 'host',
      screen: event.kind === 'slide.changed',
    })
    const now = Date.now()
    for (const role of roles) {
      if (event.kind === 'qr.changed' && role === 'guest') continue
      for (const id of io.sockets.adapter.rooms.get(room(event.sid, role)) ?? []) {
        const socket = io.sockets.sockets.get(id)
        const sub = socket && subscriptions.get(socket)
        if (!socket || !sub) continue
        if (sub.expiresAt !== null && sub.expiresAt <= now) {
          evictUnauthorized(socket, sub)
          continue
        }
        if (event.kind === 'session.ended') {
          evictEnded(socket, sub)
          continue
        }
        const rev = event.versions[sub.role]
        if (rev <= sub.rev) continue
        const consecutive = rev === sub.rev + 1
        sub.rev = rev
        const head = {
          sid: event.sid,
          rev,
          ...(sub.role === 'presenter' ? { controlVersion: event.controlVersion } : {}),
        }
        if (!consecutive) {
          socket.emit('view.head', head)
          continue
        }
        const changes =
          event.kind === 'slide.changed'
            ? [
                {
                  kind: event.kind,
                  currentSlideId: event.slideId,
                  ...(sub.role === 'projector'
                    ? {}
                    : { newlyPublishedIds: event.newlyPublishedIds }),
                },
              ]
            : [{ kind: event.kind, visible: event.visible }]
        socket.emit('view.changed', { ...head, changes })
      }
    }
  }
  sessions.changes.on('commit', committed)

  function discussionChanged(event: DiscussionChange) {
    if (event.projection) quizChanged({ sid: event.sid, audience: 'host' })
    for (const [socket, sub] of subscriptions) {
      if (sub.sid !== event.sid) continue
      if (sub.role === 'projector') {
        if (event.projection) socket.emit('projection.changed', { sid: event.sid })
      } else if (
        sub.role === 'presenter' ||
        event.audience === 'room' ||
        event.audience === sub.actor
      ) {
        socket.emit('discussion.changed', { sid: event.sid })
      }
    }
  }
  discussion.changes.on('commit', discussionChanged)

  let sweeping = false
  const timer = setInterval(() => {
    if (sweeping || !subscriptions.size) return
    sweeping = true
    void (async () => {
      try {
        const entries = [...subscriptions.entries()]
        const sids = [...new Set(entries.map(([, s]) => s.sid))]
        const tokenHashes = [
          ...new Set(entries.map(([, s]) => s.tokenHash).filter((v): v is string => Boolean(v))),
        ]
        const grantIds = [
          ...new Set(
            entries
              .filter(([, s]) => s.role === 'projector')
              .map(([, s]) => s.actor)
          ),
        ]
        const batch = await sessions.headsBatch(sids, tokenHashes, grantIds)
        const bySid = new Map(batch.sessions.map((row) => [row.sid, row]))
        const validTokens = new Set(batch.tokens)
        const validGrants = new Set(batch.grants)
        const now = Date.now()
        for (const [socket, sub] of entries) {
          if (subscriptions.get(socket) !== sub) continue
          if (
            (sub.expiresAt !== null && sub.expiresAt <= now) ||
            (sub.tokenHash && !validTokens.has(sub.tokenHash)) ||
            (sub.role === 'projector' && !validGrants.has(sub.actor))
          ) {
            evictUnauthorized(socket, sub)
            continue
          }
          const row = bySid.get(sub.sid)
          if (!row) {
            leave(socket)
            socket.emit('view.unavailable', { ok: false, status: 404, error: 'NOT_FOUND' })
            socket.disconnect(true)
            continue
          }
          if (row.status === 'Ended') {
            evictEnded(socket, sub)
            continue
          }
          socket.emit('view.head', headFor(row, sub.role))
        }
      } catch (err) {
        console.error('[realtime.head]', err instanceof Error ? err.message : 'sweep_failed')
      } finally {
        sweeping = false
      }
    })()
  }, 5000)
  timer.unref()

  io.on('connection', (socket) => {
    let attempt = 0
    const subscribeTimeout = setTimeout(() => {
      if (!subscriptions.has(socket)) socket.disconnect(true)
    }, 5000)
    subscribeTimeout.unref()

    socket.on('subscribe', async (payload, ack: Reply) => {
      if (typeof ack !== 'function') return
      const currentAttempt = ++attempt
      const previous = subscriptions.get(socket)
      if (previous) {
        leave(socket)
        await socket.leave(room(previous.sid, previous.role))
      }
      try {
        const role = asRole(payload?.role),
          sid = payload?.sid,
          rawScreen = socket.handshake.auth?.token
        if (role === 'projector' && rawScreen !== undefined && typeof rawScreen !== 'string') {
          throw new UnauthorizedException()
        }
        const screen = typeof rawScreen === 'string' ? rawScreen : undefined
        const { head, actor, expiresAt, tokenHash } = await sessions.subscription(
          socket.request,
          sid,
          role,
          screen
        )
        if (!socket.connected) return
        if (attempt !== currentAttempt) {
          ack({ ok: false, status: 409, error: 'SUPERSEDED' })
          return
        }
        clearTimeout(subscribeTimeout)
        const sub: Subscription = { role, sid, screen, rev: head.rev, actor, expiresAt, tokenHash }
        if (expiresAt !== null) {
          const delayMs = Math.min(Math.max(0, expiresAt - Date.now()), MAX_TIMEOUT_MS)
          sub.expiryTimer = setTimeout(() => evictUnauthorized(socket, sub), delayMs)
          sub.expiryTimer.unref()
        }
        subscriptions.set(socket, sub)
        if (role === 'guest') attendance(sid, actor, 1)
        try {
          await socket.join(room(sid, role))
          const snapshot = await sessions.snapshot(socket.request, sid, role, screen)
          if (subscriptions.get(socket) !== sub) {
            if (socket.connected) ack({ ok: false, status: 409, error: 'SUPERSEDED' })
            return
          }
          sub.rev = Math.max(sub.rev, snapshot.rev)
          ack({ ok: true, snapshot })
        } catch (e) {
          if (subscriptions.get(socket) === sub) {
            leave(socket)
            await socket.leave(room(sid, role))
          }
          throw e
        }
      } catch (e) {
        ack(failure(e, 'subscribe'))
      }
    })
    socket.on('discussion.command', async (payload, ack: Reply) => {
      if (typeof ack !== 'function') return
      const sub = subscriptions.get(socket)
      if (!sub || sub.role === 'projector') {
        ack({ ok: false, status: 403 })
        return
      }
      if (sub.expiresAt !== null && sub.expiresAt <= Date.now()) {
        ack({ ok: false, status: 401, error: 'LOGIN_REQUIRED' })
        evictUnauthorized(socket, sub)
        return
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        ack({ ok: false, status: 400, error: 'INVALID_COMMAND' })
        return
      }
      if (payload.sid !== sub.sid) {
        ack({ ok: false, status: 403 })
        return
      }
      const { sid, ...command } = payload
      try {
        ack({ ok: true, ack: await discussion.command(socket.request, sid, sub.role, command) })
      } catch (e) {
        ack(failure(e, 'discussion.command'))
      }
    })
    socket.on('command', async (payload, ack: Reply) => {
      if (typeof ack !== 'function') return
      const sub = subscriptions.get(socket)
      if (!sub || sub.role !== 'presenter') {
        ack({ ok: false, status: 403 })
        return
      }
      if (sub.expiresAt !== null && sub.expiresAt <= Date.now()) {
        ack({ ok: false, status: 401, error: 'LOGIN_REQUIRED' })
        evictUnauthorized(socket, sub)
        return
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        ack({ ok: false, status: 400, error: 'INVALID_COMMAND' })
        return
      }
      if (payload.sid !== sub.sid) {
        ack({ ok: false, status: 403 })
        return
      }
      try {
        ack(await sessions.command(socket.request, sub.sid, payload))
      } catch (e) {
        ack(failure(e, 'command'))
      }
    })
    socket.on('quiz.command', async (payload, ack: Reply) => {
      if (typeof ack !== 'function') return
      const sub = subscriptions.get(socket)
      if (!sub || sub.role === 'projector') {
        ack({ ok: false, status: 403 })
        return
      }
      if (sub.expiresAt !== null && sub.expiresAt <= Date.now()) {
        ack({ ok: false, status: 401, error: 'LOGIN_REQUIRED' })
        evictUnauthorized(socket, sub)
        return
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        ack({ ok: false, status: 400, error: 'INVALID_COMMAND' })
        return
      }
      if (payload.sid !== sub.sid) {
        ack({ ok: false, status: 403 })
        return
      }
      const { sid, ...command } = payload
      try {
        ack({ ok: true, ack: await quiz.command(socket.request, sid, sub.role, command) })
      } catch (e) {
        ack(failure(e, 'quiz.command'))
      }
    })
    socket.on('disconnect', () => {
      clearTimeout(subscribeTimeout)
      leave(socket)
    })
  })
  return () => {
    clearInterval(timer)
    sessions.identity.revocations.off('revoke', onRevoke)
    quizEvents.off('change', quizChanged)
    sessions.changes.off('commit', committed)
    discussion.changes.off('commit', discussionChanged)
    io.disconnectSockets(true)
    io.close()
  }
}
