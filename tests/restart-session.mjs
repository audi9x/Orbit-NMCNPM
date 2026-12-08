import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

// Uses the disposable cluster owned by scripts/verify.mjs.
export async function verifyRestart(env, restart) {
  async function request(origin, path, auth = {}, body) {
    const res = await fetch(origin + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Origin: origin,
        ...auth,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    assert.ok(res.ok, 'HTTP ' + res.status + ' for ' + path.split('?')[0])
    return res
  }
  function cookie(res) {
    return { Cookie: res.headers.getSetCookie()[0].split(';')[0] }
  }
  const teacher = env.TEACHER_ORIGIN,
    room = env.CLASS_ORIGIN
  const owner = cookie(
    await request(
      teacher,
      '/auth/login',
      {},
      { email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD }
    )
  )
  const decks = await (await request(teacher, '/presentations', owner)).json()
  const { sid } = await (
    await request(
      teacher,
      '/presentations/' +
        decks.find((d) => d.id === 'ticketbox').id +
        '/sessions',
      owner,
      { requestId: randomUUID() }
    )
  ).json()
  const base = '/sessions/' + sid
  const view = async (origin, role, auth) =>
    (await request(origin, base + '/views/' + role, auth)).json()
  const initial = await view(teacher, 'presenter', owner)
  const guest = cookie(
    await request(
      room,
      '/join',
      {},
      { code: new URL(initial.joinUrl).searchParams.get('j') }
    )
  )
  const issued = await (
    await request(teacher, base + '/projector-tickets', owner, {})
  ).json()
  const ticket = new URLSearchParams(new URL(issued.url).hash.slice(1)).get(
    'ticket'
  )
  const grant = await (
    await request(room, '/projector/exchange', {}, { ticket })
  ).json()
  const projector = { Authorization: 'Bearer ' + grant.token }
  const target = initial.outline[3].slideId
  const command = {
    kind: 'slide.select',
    data: { slideId: target },
    expectedControlVersion: initial.controlVersion,
    requestId: randomUUID(),
  }
  const send = async (c) =>
    (await request(teacher, base + '/commands', owner, c)).json()
  const ack = await send(command)
  const qr = await send({
    kind: 'qr.set',
    data: { visible: false },
    expectedControlVersion: ack.controlVersion,
    requestId: randomUUID(),
  })
  const before = await Promise.all([
    view(teacher, 'presenter', owner),
    view(room, 'guest', guest),
    view(room, 'projector', projector),
  ])
  await restart()
  const host = await view(teacher, 'presenter', owner),
    audience = await view(room, 'guest', guest),
    screen = await view(room, 'projector', projector)
  for (const [i, v] of [host, audience, screen].entries()) {
    assert.equal(v.sid, sid)
    assert.equal(v.currentSlideId, target)
    assert.equal(v.rev, before[i].rev)
  }
  assert.equal(host.controlVersion, qr.controlVersion)
  assert.equal(screen.qrVisible, false)
  assert.equal(screen.notes, undefined)
  assert.deepEqual(
    audience.published.map((x) => x.slideId),
    [initial.currentSlideId, target]
  )
  assert.equal((await send(command)).controlVersion, ack.controlVersion)
  assert.equal((await view(teacher, 'presenter', owner)).rev, before[0].rev)
  await send({
    kind: 'session.end',
    data: {},
    expectedControlVersion: host.controlVersion,
    requestId: randomUUID(),
  })
  console.log(
    'PASS · Restart Nest: cùng PostgreSQL, cookie/grant, publication, QR, revision và replay.'
  )
}
