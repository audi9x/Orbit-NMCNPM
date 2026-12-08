import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { EventEmitter, once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { io } from 'socket.io-client'

async function freePort() {
  const srv = createNetServer()
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  const port = srv.address().port
  await new Promise((done) => srv.close(done))
  return port
}

const port = await freePort()
process.env.TEACHER_ORIGIN = `http://localhost:${port}`
process.env.CLASS_ORIGIN = `http://127.0.0.1:${port}`

const { realtime } = await import('../apps/api/dist/realtime.js')

function createHarness(overrides = {}) {
  const revocations = new EventEmitter()
  const sessionChanges = new EventEmitter()
  const discussionChanges = new EventEmitter()
  const sessions = {
    identity: { revocations },
    changes: sessionChanges,
    subscription: async (_req, sid, role, screen) => {
      if (overrides.subscription) return overrides.subscription(_req, sid, role, screen)
      return {
        actor: role + '-actor',
        expiresAt: role === 'guest' ? null : Date.now() + 60_000,
        tokenHash: role === 'presenter' ? 'presenter-token-hash' : undefined,
        head: { sid, rev: 1, ...(role === 'presenter' ? { controlVersion: 1 } : {}) },
      }
    },
    snapshot: async (_req, sid, role, screen) => {
      if (overrides.snapshot) return overrides.snapshot(_req, sid, role, screen)
      return {
        sid,
        status: 'Active',
        presentationTitle: 'Kiến trúc phần mềm',
        rev: 1,
        currentSlideId: 'S1',
        slide: { schemaVersion: 1, slideId: 'S1', layout: 'title', title: 'Mở đầu', elements: [] },
        ...(role === 'presenter' ? { controlVersion: 1 } : {}),
      }
    },
    headsBatch: async () => ({ sessions: [], tokens: [], grants: [] }),
    command: async (_req, sid, payload) => {
      if (overrides.command) return overrides.command(_req, sid, payload)
      return { ok: true, sid, controlVersion: 2 }
    },
  }
  const discussion = {
    changes: discussionChanges,
    command: async (_req, sid, role, cmd) => ({ sid, role, cmd }),
  }
  const quiz = {
    command: async (_req, sid, role, cmd) => ({ sid, role, cmd }),
  }
  return { sessions, discussion, quiz, revocations, sessionChanges }
}

async function startGateway(harness) {
  const httpServer = createServer()
  const closeRealtime = realtime(httpServer, harness.sessions, harness.discussion, harness.quiz)
  httpServer.listen(port)
  await once(httpServer, 'listening')
  const clients = []
  function connect(surface, opts = {}) {
    const base =
      surface === 'teacher' ? process.env.TEACHER_ORIGIN : process.env.CLASS_ORIGIN
    const client = io(base, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      autoConnect: false,
      extraHeaders: {
        Origin: opts.origin ?? base,
        ...(opts.headers || {}),
      },
      ...(opts.auth !== undefined ? { auth: opts.auth } : {}),
    })
    clients.push(client)
    return client
  }
  async function close() {
    for (const c of clients) c.disconnect()
    closeRealtime()
    if (httpServer.listening) {
      await new Promise((done) => httpServer.close(() => done()))
    }
  }
  return { connect, close }
}

test('allowRequest accepts matching Host/Origin pairs and rejects cross-origin handshakes', async () => {
  const harness = createHarness()
  const gw = await startGateway(harness)
  try {
    const validTeacher = gw.connect('teacher')
    validTeacher.connect()
    await once(validTeacher, 'connect', { signal: AbortSignal.timeout(4000) })
    assert.equal(validTeacher.connected, true)

    const validClass = gw.connect('class')
    validClass.connect()
    await once(validClass, 'connect', { signal: AbortSignal.timeout(4000) })
    assert.equal(validClass.connected, true)

    const crossOrigin = gw.connect('teacher', { origin: process.env.CLASS_ORIGIN })
    crossOrigin.connect()
    const [err] = await once(crossOrigin, 'connect_error', { signal: AbortSignal.timeout(4000) })
    assert.ok(err)
    assert.equal(crossOrigin.connected, false)
  } finally {
    await gw.close()
  }
})

test('CommittedChange isolates role payloads, emits view.changed vs view.head, and disconnects on revoke or session.ended', async () => {
  const sid = randomUUID()
  const harness = createHarness()
  const gw = await startGateway(harness)
  try {
    const presenter = gw.connect('teacher')
    const projector = gw.connect('class', { auth: { token: 'a'.repeat(43) } })
    const guest = gw.connect('class')

    presenter.connect()
    projector.connect()
    guest.connect()
    await Promise.all(
      [presenter, projector, guest].map((s) =>
        once(s, 'connect', { signal: AbortSignal.timeout(4000) })
      )
    )

    assert.equal(
      (await presenter.timeout(3000).emitWithAck('subscribe', { sid, role: 'presenter' })).ok,
      true
    )
    assert.equal(
      (await projector.timeout(3000).emitWithAck('subscribe', { sid, role: 'projector' })).ok,
      true
    )
    assert.equal(
      (await guest.timeout(3000).emitWithAck('subscribe', { sid, role: 'guest' })).ok,
      true
    )

    let guestReceivedQr = false
    guest.once('view.changed', () => {
      guestReceivedQr = true
    })
    const presenterQrP = once(presenter, 'view.changed', { signal: AbortSignal.timeout(3000) })
    const projectorQrP = once(projector, 'view.changed', { signal: AbortSignal.timeout(3000) })

    harness.sessionChanges.emit('commit', {
      sid,
      kind: 'qr.changed',
      slideId: 'S1',
      newlyPublishedIds: [],
      visible: false,
      controlVersion: 2,
      versions: { presenter: 2, projector: 2, guest: 1 },
    })

    const [[presenterQr], [projectorQr]] = await Promise.all([presenterQrP, projectorQrP])
    assert.equal(presenterQr.controlVersion, 2)
    assert.equal(projectorQr.controlVersion, undefined)
    assert.equal(guestReceivedQr, false)

    // Non-consecutive rev jump emits view.head instead of view.changed.
    const guestHeadP = once(guest, 'view.head', { signal: AbortSignal.timeout(3000) })
    const presenterSlideP = once(presenter, 'view.changed', { signal: AbortSignal.timeout(3000) })
    harness.sessionChanges.emit('commit', {
      sid,
      kind: 'slide.changed',
      slideId: 'S2',
      newlyPublishedIds: ['S2'],
      visible: false,
      controlVersion: 3,
      versions: { presenter: 3, projector: 3, guest: 4 },
    })
    const [[guestHead], [presenterSlide]] = await Promise.all([guestHeadP, presenterSlideP])
    assert.equal(guestHead.rev, 4)
    assert.equal(guestHead.controlVersion, undefined)
    assert.equal(presenterSlide.controlVersion, 3)

    // Revoking presenter token disconnects only presenter with view.unavailable.
    const unavailableP = once(presenter, 'view.unavailable', { signal: AbortSignal.timeout(3000) })
    const presenterDiscP = once(presenter, 'disconnect', { signal: AbortSignal.timeout(3000) })
    harness.revocations.emit('revoke', 'presenter-token-hash')
    const [[unavail]] = await Promise.all([unavailableP, presenterDiscP])
    assert.equal(unavail.status, 401)
    assert.equal(guest.connected, true)

    // Ending session disconnects remaining subscribers with session.ended.
    const endedP = once(guest, 'session.ended', { signal: AbortSignal.timeout(3000) })
    const guestDiscP = once(guest, 'disconnect', { signal: AbortSignal.timeout(3000) })
    harness.sessionChanges.emit('commit', {
      sid,
      kind: 'session.ended',
      slideId: 'S2',
      newlyPublishedIds: [],
      visible: false,
      controlVersion: 4,
      versions: { presenter: 4, projector: 4, guest: 5 },
    })
    const [[ended]] = await Promise.all([endedP, guestDiscP])
    assert.equal(ended.sid, sid)
  } finally {
    await gw.close()
  }
})

test('Concurrent subscribe replies SUPERSEDED, non-string projector token fails 401, and expired sockets are evicted on command', async () => {
  const sid = randomUUID()
  let subscriptionCalls = 0
  let releaseFirst
  const firstGate = new Promise((resolve) => {
    releaseFirst = resolve
  })
  let forcedExpiresAt = Date.now() + 60_000

  const harness = createHarness({
    subscription: async (_req, targetSid, role) => {
      const idx = ++subscriptionCalls
      if (idx === 1) await firstGate
      return {
        actor: role + '-actor',
        expiresAt: forcedExpiresAt,
        tokenHash: 'tok-1',
        head: { sid: targetSid, rev: idx, ...(role === 'presenter' ? { controlVersion: 1 } : {}) },
      }
    },
  })
  const gw = await startGateway(harness)
  try {
    // Non-string projector auth.token rejected with 401 before sessions.subscription.
    const badProjector = gw.connect('class', { auth: { token: { bad: 1 } } })
    badProjector.connect()
    await once(badProjector, 'connect', { signal: AbortSignal.timeout(4000) })
    const badAck = await badProjector
      .timeout(3000)
      .emitWithAck('subscribe', { sid, role: 'projector' })
    assert.equal(badAck.ok, false)
    assert.equal(badAck.status, 401)
    assert.equal(subscriptionCalls, 0)

    // Overlapping subscribe on same socket resolves first attempt with 409 SUPERSEDED.
    const presenter = gw.connect('teacher')
    presenter.connect()
    await once(presenter, 'connect', { signal: AbortSignal.timeout(4000) })

    const firstSub = presenter.timeout(3000).emitWithAck('subscribe', { sid, role: 'presenter' })
    const secondSub = presenter.timeout(3000).emitWithAck('subscribe', { sid, role: 'presenter' })
    releaseFirst()

    const [ack1, ack2] = await Promise.all([firstSub, secondSub])
    assert.deepEqual(ack1, { ok: false, status: 409, error: 'SUPERSEDED' })
    assert.equal(ack2.ok, true)

    // Non-object command payload returns 400 INVALID_COMMAND instead of throwing TypeError.
    for (const evt of ['command', 'discussion.command', 'quiz.command']) {
      const invalidAck = await presenter.timeout(3000).emitWithAck(evt, null)
      assert.deepEqual(invalidAck, { ok: false, status: 400, error: 'INVALID_COMMAND' })
    }

    // Socket whose subscription has expired is immediately evicted with 401 LOGIN_REQUIRED on command.
    const expiringPresenter = gw.connect('teacher')
    expiringPresenter.connect()
    await once(expiringPresenter, 'connect', { signal: AbortSignal.timeout(4000) })
    const realNow = Date.now
    try {
      const baseNow = realNow()
      harness.sessions.subscription = async (_req, targetSid) => ({
        actor: 'presenter-exp',
        expiresAt: baseNow + 30_000,
        tokenHash: 'tok-exp',
        head: { sid: targetSid, rev: 1, controlVersion: 1 },
      })
      const subOk = await expiringPresenter
        .timeout(3000)
        .emitWithAck('subscribe', { sid, role: 'presenter' })
      assert.equal(subOk.ok, true)

      Date.now = () => baseNow + 31_000
      let commandCalled = false
      harness.sessions.command = async () => {
        commandCalled = true
        return { ok: true }
      }
      const unavailP = once(expiringPresenter, 'view.unavailable', {
        signal: AbortSignal.timeout(3000),
      })
      const discP = once(expiringPresenter, 'disconnect', {
        signal: AbortSignal.timeout(3000),
      })
      const expiredAck = await expiringPresenter
        .timeout(3000)
        .emitWithAck('command', { sid, kind: 'qr.set', expectedControlVersion: 1 })
      assert.deepEqual(expiredAck, { ok: false, status: 401, error: 'LOGIN_REQUIRED' })
      assert.equal(commandCalled, false)
      const [[unavailMsg]] = await Promise.all([unavailP, discP])
      assert.equal(unavailMsg.status, 401)
    } finally {
      Date.now = realNow
    }
  } finally {
    await gw.close()
  }
})