import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { io } from 'socket.io-client'
import { once } from 'node:events'

const t = process.env.TEACHER_ORIGIN,
  c = process.env.CLASS_ORIGIN
function call(origin, path, { body, cookie, token, from = origin } = {}) {
  const headers = { Origin: from }
  if (cookie) headers.Cookie = cookie
  if (token) headers.Authorization = 'Bearer ' + token
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  return fetch(origin + '/api' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}
function sessionCookie(response) {
  return response.headers.getSetCookie()[0].split(';')[0]
}
async function json(res, status) {
  assert.equal(res.status, status, await res.clone().text())
  return res.json()
}
async function open() {
  const res = await call(t, '/auth/login', {
    body: { email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD },
  })
  await json(res, 200)
  const cookie = sessionCookie(res),
    id = randomUUID()
  const start = (key) =>
    call(t, '/presentations/ticketbox/sessions', { cookie, body: { requestId: key } })
  const { sid } = await json(await start(id), 201)
  const snap = (role = 'presenter') => call(t, '/sessions/' + sid + '/views/' + role, { cookie })
  const state = await json(await snap(), 200)
  return {
    cookie,
    sid,
    state,
    snap,
    start,
    id,
    cmd: (body) => call(t, '/sessions/' + sid + '/commands', { cookie, body }),
  }
}
const command = (v, id, req = randomUUID()) => ({
  kind: 'slide.select',
  requestId: req,
  expectedControlVersion: v,
  data: { slideId: id },
})
async function join(url) {
  const res = await call(c, '/join', { body: { code: new URL(url).searchParams.get('j') } })
  await json(res, 201)
  return sessionCookie(res)
}
test('US1 · open replay, unique screen ticket, role-scoped snapshot and QR', async () => {
  const a = await open()
  assert.equal((await json(await a.start(a.id), 201)).sid, a.sid)
  assert.equal(a.state.slide.slideId, 'S1')
  assert.equal(a.state.outline.length, 6)
  assert.ok(a.state.notes)
  const ticket = (
    await json(
      await call(t, '/sessions/' + a.sid + '/projector-tickets', { cookie: a.cookie, body: {} }),
      201
    )
  ).url
  const payload = { ticket: new URLSearchParams(new URL(ticket).hash.slice(1)).get('ticket') }
  const exchange = () => call(c, '/projector/exchange', { body: payload })
  const screen = await json(await exchange(), 201)
  assert.equal((await exchange()).status, 401)
  const view = await json(
    await call(c, '/sessions/' + a.sid + '/views/projector', { token: screen.token }),
    200
  )
  assert.equal(view.currentSlideId, 'S1')
  assert.equal(view.notes, undefined)
  assert.equal(view.outline, undefined)
  const ack = await json(
    await a.cmd({
      kind: 'qr.set',
      requestId: randomUUID(),
      expectedControlVersion: 1,
      data: { visible: false },
    }),
    200
  )
  assert.equal(ack.controlVersion, 2)
  const after = await json(
    await call(c, '/sessions/' + a.sid + '/views/projector', { token: screen.token }),
    200
  )
  assert.equal(after.joinUrl, undefined)
  assert.equal((await json(await a.snap(), 200)).joinUrl, a.state.joinUrl)
  assert.equal(
    (await call(c, '/sessions/' + a.sid + '/slides/S2?role=projector', { token: screen.token }))
      .status,
    404
  )
  await json(await a.cmd(command(2, 'S2')), 200)
  const currentScreen = await json(
    await call(c, '/sessions/' + a.sid + '/views/projector', { token: screen.token }),
    200
  )
  assert.equal(currentScreen.slide.slideId, 'S2')
  for (const marker of [
    'notes',
    'outline',
    'nextSlide',
    'speakerNotes',
    'controlVersion',
    'S5',
    'Thời hạn giữ ghế',
  ])
    assert.ok(!JSON.stringify(currentScreen).includes(marker), marker)
  assert.equal(
    (await call(c, '/sessions/' + a.sid + '/slides/S1?role=projector', { token: screen.token }))
      .status,
    404
  )
})
test('US2/3 · durable publication, direct reads, independent sessions and concurrent control', async () => {
  const a = await open(),
    b = await open(),
    guest = await join(a.state.joinUrl),
    guestB = await join(b.state.joinUrl)
  const q = command(1, 'S2')
  const replies = await Promise.all([a.cmd(q), a.cmd(command(1, 'S2'))])
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409])
  const stale = await replies.find((r) => r.status === 409).json()
  assert.equal(stale.code, 'STALE_CONTROL_VERSION')
  const key = randomUUID(),
    to4 = command(2, 'S4', key)
  assert.equal((await json(await a.cmd(to4), 200)).controlVersion, 3)
  assert.equal((await json(await a.cmd(to4), 200)).controlVersion, 3)
  assert.equal((await a.cmd(command(3, 'S1', key))).status, 409)
  const lateGuest = await join(a.state.joinUrl)
  assert.equal(
    (await json(await call(c, '/sessions/' + a.sid + '/views/guest', { cookie: lateGuest }), 200))
      .currentSlideId,
    'S4'
  )
  await json(await a.cmd(command(3, 'S2')), 200)
  const g = await json(await call(c, '/sessions/' + a.sid + '/views/guest', { cookie: guest }), 200)
  assert.deepEqual(
    g.published.map((x) => x.slideId),
    ['S1', 'S2', 'S4']
  )
  for (const marker of [
    'notes',
    'outline',
    'nextSlide',
    'speakerNotes',
    'controlVersion',
    'S3',
    'S5',
    'S6',
    'Thời hạn giữ ghế',
  ])
    assert.ok(!JSON.stringify(g).includes(marker), marker)
  const read = (sid, id, cookie) => call(c, '/sessions/' + sid + '/slides/' + id, { cookie })
  assert.equal((await read(a.sid, 'S4', guest)).status, 200)
  for (const id of ['S3', 'S5']) assert.equal((await read(a.sid, id, guest)).status, 404)
  assert.equal((await read(a.sid, 'S2', guestB)).status, 404)
  assert.equal((await read(b.sid, 'S4', guestB)).status, 404)
  assert.equal(
    (await call(c, '/sessions/' + a.sid + '/commands', { cookie: guest, body: command(4, 'S5') }))
      .status,
    403
  )
  assert.equal(
    (
      await call(t, '/sessions/' + a.sid + '/commands', {
        cookie: a.cookie,
        from: c,
        body: command(4, 'S5'),
      })
    ).status,
    403
  )
  await json(
    await a.cmd({
      kind: 'session.end',
      requestId: randomUUID(),
      expectedControlVersion: 4,
      data: {},
    }),
    200
  )
  assert.equal((await read(a.sid, 'S1', guest)).status, 410)
  assert.equal(
    (await call(c, '/join', { body: { code: new URL(a.state.joinUrl).searchParams.get('j') } }))
      .status,
    410
  )
})
test('US3 · socket command uses the same handler and rejects guest control', async () => {
  const a = await open(),
    guest = await join(a.state.joinUrl)
  const mk = (origin, cookie) =>
    io(origin, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      autoConnect: false,
      extraHeaders: { Origin: origin, Cookie: cookie },
    })
  const teacher = mk(t, a.cookie),
    student = mk(c, guest)
  try {
    const ready = [teacher, student].map((s) =>
      once(s, 'connect', { signal: AbortSignal.timeout(8000) })
    )
    teacher.connect()
    student.connect()
    await Promise.all(ready)
    const send = (s, event, data) => s.timeout(6000).emitWithAck(event, data)
    assert.ok((await send(teacher, 'subscribe', { sid: a.sid, role: 'presenter' })).ok)
    assert.ok((await send(student, 'subscribe', { sid: a.sid, role: 'guest' })).ok)
    assert.equal((await send(student, 'command', { ...command(1, 'S2'), sid: a.sid })).status, 403)
    const event = once(student, 'view.changed', { signal: AbortSignal.timeout(8000) })
    assert.equal(
      (await send(teacher, 'command', { ...command(1, 'S4'), sid: a.sid })).controlVersion,
      2
    )
    const [msg] = await event
    assert.equal(msg.changes[0].currentSlideId, 'S4')
    assert.equal(msg.controlVersion, undefined)
  } finally {
    teacher.disconnect()
    student.disconnect()
  }
})
