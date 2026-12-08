import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { rosterClient } from './roster-client.mjs'
import { io } from 'socket.io-client'

export async function exerciseDiscussion(env, restart) {
  const { login, json, create, preview, confirm, open, claim, proof, publicCall, teacherCall } =
    rosterClient(env)
  const owner = await login(),
    group = await create(owner, 'TEST tương tác ' + randomUUID().slice(0, 8))
  const list = await preview(group.id, owner, 'MSSV,Họ tên\n001A,Sinh viên Mẫu Ánh')
  await confirm(group.id, owner, list.id).then(json)
  const { sid, code, view } = await open(owner, group.id, true),
    student = proof(await claim(code, '001A')),
    guest = proof(await publicCall('/join', { code }))
  const route = '/sessions/' + sid + '/discussion?role=',
    body = (kind, fields = {}) => ({ requestId: randomUUID(), kind, ...fields })
  const host = (b) => teacherCall(route + 'presenter', b, owner),
    who = (cookie, b) => publicCall(route + 'guest', b, cookie)
  const send = async (fn, kind, fields) => json(await fn(body(kind, fields)))
  const a = (b) => who(student, b),
    b = (cmd) => who(guest, cmd)
  const room = body('post', { text: 'Xin chào lớp' })
  const copies = await Promise.all([a(room).then(json), a(room).then(json)])
  assert.equal(copies[0].id, copies[1].id)
  assert.equal((await a({ ...room, text: 'Nội dung khác' })).status, 409)
  const m = copies[0].id
  const q = await send(a, 'ask', { text: 'Câu riêng', slideId: view.currentSlideId })
  const reply = await send(host, 'reply', { id: q.id, text: 'Phản hồi riêng' })
  assert.ok((await a().then(json)).messages.find((x) => x.id === reply.id))
  assert.ok(!(await b().then(json)).messages.some((x) => x.id === q.id || x.id === reply.id))
  assert.equal((await b(body('react', { id: q.id, emoji: '👍', on: true }))).status, 404)
  assert.equal((await b(body('delete', { id: q.id }))).status, 404)
  assert.equal((await b(body('delete', { id: m }))).status, 403)
  assert.equal((await a(body('post', { text: ' ', name: 'Host' }))).status, 400)
  assert.equal((await a(body('post', { text: ' '.repeat(2) }))).status, 400)
  assert.equal((await a(body('post', { text: 'a'.repeat(401) }))).status, 400)
  assert.equal((await b(body('pin', { id: m, on: true }))).status, 403)
  await send(host, 'pin', { id: m, on: true })
  await send(a, 'react', { id: m, emoji: '👍', on: true })
  await send(b, 'react', { id: m, emoji: '👍', on: true })
  await send(a, 'react', { id: m, emoji: '💡', on: true })
  await send(a, 'react', { id: m, emoji: '👍', on: false })
  const mine = (await a().then(json)).messages.find((x) => x.id === m)
  assert.equal(mine.name, 'Sinh viên Mẫu Ánh')
  assert.equal(mine.pinned, true)
  assert.deepEqual(mine.reactions['👍'], { count: 1, mine: false })
  assert.deepEqual(mine.reactions['💡'], { count: 1, mine: true })
  await send(a, 'react', { id: reply.id, emoji: '💡', on: true })
  const quick = body('quick', { emoji: '👏', slideId: view.currentSlideId })
  await a(quick).then(json)
  await a(quick).then(json)
  const limited = await a(body('quick', { emoji: '👍', slideId: view.currentSlideId }))
  assert.equal(limited.status, 429)
  assert.ok([1, 2].includes((await limited.json()).retryAfterSeconds))
  assert.equal((await b(body('quick', { emoji: '👍', slideId: 'S2' }))).status, 404)
  const admin = await host().then(json),
    person = admin.members.find((x) => x.name === 'Sinh viên Mẫu Ánh')
  assert.equal(admin.quick[view.currentSlideId]['👏'], 1)
  await send(host, 'lock', { on: true })
  assert.equal((await a(body('post', { text: 'Tin bị khóa' }))).status, 403)
  await send(b, 'ask', { text: 'Hỏi khi khóa', slideId: view.currentSlideId })
  await send(host, 'mute', { id: person.id, on: true })
  assert.equal(
    (await a(body('ask', { text: 'Bị mute', slideId: view.currentSlideId }))).status,
    403
  )
  const grant = await teacherCall('/sessions/' + sid + '/projector-tickets', {}, owner).then(json)
  const ticket = new URLSearchParams(new URL(grant.url).hash.slice(1)).get('ticket')
  const screen = await publicCall('/projector/exchange', { ticket }).then(json)
  // A second, authenticated subscription on each socket is an ordering barrier:
  // all events from earlier committed writes have reached that same connection.
  const peers = [
    { role: 'presenter', origin: env.TEACHER_ORIGIN, cookie: owner },
    { role: 'guest', origin: env.CLASS_ORIGIN, cookie: guest },
    { role: 'guest', origin: env.CLASS_ORIGIN, cookie: student },
    { role: 'projector', origin: env.CLASS_ORIGIN, token: screen.token },
  ].map((peer) => {
    const socket = io(peer.origin, {
      forceNew: true,
      transports: ['websocket'],
      reconnection: false,
      auth: { token: peer.token },
      extraHeaders: { Origin: peer.origin, ...(peer.cookie ? { Cookie: peer.cookie } : {}) },
    })
    const events = []
    socket.on('discussion.changed', (data) => events.push(['discussion', data]))
    socket.on('projection.changed', (data) => events.push(['projection', data]))
    return {
      socket,
      events,
      subscribe: async () =>
        assert.ok(
          (await socket.timeout(6000).emitWithAck('subscribe', { sid, role: peer.role })).ok
        ),
    }
  })
  try {
    await Promise.all(peers.map((p) => p.subscribe()))
    const hidden = await send(b, 'ask', { slideId: view.currentSlideId, text: 'Riêng của Guest' })
    await send(host, 'reply', { id: hidden.id, text: 'Dành riêng cho Guest' })
    await send(b, 'react', { id: hidden.id, emoji: '👍', on: true })
    await send(host, 'project', { id: hidden.id })
    await Promise.all(peers.map((p) => p.subscribe()))
    assert.deepEqual(
      peers.map((p) => p.events.map(([kind]) => kind)),
      [
        ['discussion', 'discussion', 'discussion', 'discussion'],
        ['discussion', 'discussion', 'discussion'],
        [],
        ['projection'],
      ]
    )
    for (const { events } of peers)
      for (const [, payload] of events) assert.deepEqual(payload, { sid })
    await send(host, 'unproject')
  } finally {
    for (const peer of peers) peer.socket.disconnect()
  }
  const projectRead = (part) =>
    fetch(env.CLASS_ORIGIN + '/api/sessions/' + sid + part, {
      headers: { Authorization: 'Bearer ' + screen.token },
    })
  assert.equal((await projectRead('/discussion?role=projector')).status, 403)
  const projected = () => projectRead('/projection').then(json)
  assert.deepEqual(await projected(), { text: null })
  await send(host, 'project', { id: q.id })
  assert.deepEqual(await projected(), { text: 'Câu riêng' })
  if (restart) await restart()
  const recovered = await a().then(json)
  assert.equal(recovered.locked, true)
  assert.equal(recovered.muted, true)
  assert.equal(recovered.messages.filter((x) => x.id === m).length, 1)
  assert.equal(recovered.messages.find((x) => x.id === reply.id).text, 'Phản hồi riêng')
  assert.deepEqual(await projected(), { text: 'Câu riêng' })
  const socket = io(env.CLASS_ORIGIN, {
    transports: ['websocket'],
    extraHeaders: { Origin: env.CLASS_ORIGIN, Cookie: student },
    reconnection: false,
  })
  try {
    const ack = (event, payload) => socket.timeout(6000).emitWithAck(event, payload)
    assert.ok((await ack('subscribe', { sid, role: 'guest' })).ok)
    assert.equal(
      (await ack('discussion.command', { sid, ...body('post', { text: 'Đã mute' }) })).status,
      403
    )
    const foreign = await open(owner, null)
    assert.equal(
      (
        await ack('discussion.command', {
          sid: foreign.sid,
          ...body('post', { text: 'Sai phiên' }),
        })
      ).status,
      403
    )
    assert.ok(
      [401, 404].includes(
        (
          await publicCall(
            '/sessions/' + foreign.sid + '/discussion?role=guest',
            undefined,
            student
          )
        ).status
      )
    )
    await send(host, 'mute', { id: person.id, on: false })
    assert.equal(
      (await ack('discussion.command', { sid, ...body('post', { text: 'Phòng khóa' }) })).status,
      403
    )
    await send(host, 'lock', { on: false })
    const again = await ack('discussion.command', { sid, ...room })
    assert.ok(again.ok)
    assert.equal(again.ack.id, m)
  } finally {
    socket.disconnect()
  }
  await send(a, 'delete', { id: q.id })
  assert.deepEqual(await projected(), { text: null })
  assert.ok(!(await host().then(json)).messages.some((x) => x.id === q.id || x.id === reply.id))
  await send(host, 'delete', { id: m })
  const after = await teacherCall('/sessions/' + sid + '/views/presenter', undefined, owner).then(
    json
  )
  assert.equal(after.controlVersion, view.controlVersion)
  assert.equal(after.rev, view.rev)
  assert.equal(after.currentSlideId, view.currentSlideId)
  for (let i = 0; i < 20; i++) await send(b, 'post', { text: 'Tin thực hành ' + i })
  assert.equal((await b(body('post', { text: 'Vượt hạn mức' }))).status, 429)
  const commands = '/sessions/' + sid + '/commands'
  await teacherCall(
    commands,
    {
      kind: 'slide.select',
      data: { slideId: 'S2' },
      requestId: randomUUID(),
      expectedControlVersion: after.controlVersion,
    },
    owner
  ).then(json)
  const current = await teacherCall('/sessions/' + sid + '/views/presenter', undefined, owner).then(
    json
  )
  assert.equal(current.currentSlideId, 'S2')
  await send(b, 'quick', { emoji: '😮', slideId: 'S2' })
  const review = body('quick', { emoji: '❤️', slideId: 'S1' })
  let reviewResult = await a(review)
  if (reviewResult.status === 429) {
    const { retryAfterSeconds } = await reviewResult.json()
    await new Promise((resolve) => setTimeout(resolve, retryAfterSeconds * 1000))
    reviewResult = await a(review)
  }
  await json(reviewResult)
  await a(review).then(json)
  const totals = (await host().then(json)).quick
  assert.deepEqual(totals, { S1: { '👏': 1, '❤️': 1 }, S2: { '😮': 1 } })
  await teacherCall(
    '/sessions/' + sid + '/commands',
    {
      kind: 'session.end',
      data: {},
      requestId: randomUUID(),
      expectedControlVersion: current.controlVersion,
    },
    owner
  ).then(json)
  assert.equal((await a(room)).status, 410)
}
