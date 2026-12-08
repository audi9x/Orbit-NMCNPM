import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID, randomBytes, createHash } from 'node:crypto'
import pg from 'pg'
import { rosterClient } from './roster-client.mjs'
const {
  teacherCall,
  publicCall,
  json,
  proof,
  login,
  create,
  preview,
  confirm,
  members,
  open,
  lookup,
  claim,
  self,
} = rosterClient(process.env)
const csv = (s, head = 'MSSV,Họ tên') => head + '\n' + s
test('Import PostgreSQL · quyền chủ lớp, ma trận thay đổi, cạnh tranh và retry', async () => {
  const owner = await login(),
    { id } = await create(owner, 'TEST roster ma trận'),
    other = await create(owner, 'TEST lớp thứ hai')
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await db.connect()
  try {
    const uid = randomUUID(),
      raw = randomBytes(32).toString('base64url')
    await db.query('INSERT INTO users VALUES($1,$2,$3)', [uid, uid + '@example.invalid', 'unused'])
    await db.query("INSERT INTO auth_sessions VALUES($1,$2,now()+interval '1 hour')", [
      createHash('sha256').update(raw).digest('hex'),
      uid,
    ])
    const foreign = 'presenter=' + raw
    assert.deepEqual(await teacherCall('/classes', undefined, foreign).then(json), [])
    assert.equal((await teacherCall('/classes/' + id, undefined, foreign)).status, 404)
    assert.equal((await teacherCall('/classes/' + id, { name: 'Test' }, foreign)).status, 404)
    assert.equal(
      (
        await teacherCall(
          '/classes/' + id + '/imports?format=csv',
          Buffer.from('MSSV,Họ tên\n123,An'),
          foreign,
          true
        )
      ).status,
      404
    )
    assert.equal((await publicCall('/classes', undefined, owner)).status, 403)
    const forbidden = await create(foreign, 'TEST riêng')
    assert.equal(
      (
        await teacherCall(
          '/presentations/ticketbox/sessions',
          { classId: forbidden.id, requestId: randomUUID() },
          owner
        )
      ).status,
      404
    )
  } finally {
    await db.end()
  }
  const invalid = await preview(id, owner, csv('001,An\n001,An\n,'))
  assert.equal(invalid.id, null)
  assert.equal(invalid.counts.error, 3)
  assert.deepEqual(await members(id, owner), [])
  const p = await preview(
    id,
    owner,
    csv('001A,Ánh,N1,a@example.invalid\n001a,Bảo,N2,b@example.invalid', 'MSSV,Họ tên,Lớp,Email')
  )
  assert.equal(p.counts.add, 2)
  assert.deepEqual(await members(id, owner), [])
  assert.equal((await confirm(other.id, owner, p.id)).status, 404)
  await Promise.all([confirm(id, owner, p.id).then(json), confirm(id, owner, p.id).then(json)])
  const initial = await members(id, owner)
  const r = await preview(
    id,
    owner,
    csv('001A,Ánh,\n001a,Bảo,b@example.invalid\n003,Chi,', 'MSSV,Họ tên,Email')
  )
  assert.deepEqual(r.counts, { add: 1, update: 1, skip: 1, error: 0 })
  assert.equal(r.rows[0].before.email, 'a@example.invalid')
  assert.equal(r.rows[0].after.email, '')
  assert.equal(r.rows[0].after.group, undefined)
  const concurrent = await preview(id, owner, csv('001A,Ánh A'))
  await confirm(id, owner, concurrent.id).then(json)
  const stale = await confirm(id, owner, r.id)
  assert.equal(stale.status, 409)
  assert.deepEqual((await stale.json()).lines, [2])
  assert.equal((await members(id, owner)).length, 2)
  const reviewed = await preview(id, owner, csv('001A,Ánh B,', 'MSSV,Họ tên,Email'))
  const unrelated = await preview(id, owner, csv('001a,Bảo,N3', 'MSSV,Họ tên,Lớp'))
  await confirm(id, owner, unrelated.id).then(json)
  await confirm(id, owner, reviewed.id).then(json)
  const now = await members(id, owner)
  assert.equal(now[0].id, initial[0].id)
  assert.equal(now[0].email, '')
  assert.equal(now[0].group, 'N1')
  assert.equal(now[1].group, 'N3')
  assert.equal(now.length, 2)
  const another = await preview(other.id, owner, csv('001A,Tên lớp khác'))
  await confirm(other.id, owner, another.id).then(json)
  assert.notEqual((await members(other.id, owner))[0].id, now[0].id)
})
test('MSSV trong snapshot · giới hạn, đúng mã, chỉ một claim đồng thời, quyền Guest và mất proof', async () => {
  const owner = await login(),
    { id } = await create(owner, 'TEST lớp snapshot')
  const codes = ['A', '001', '0011', '0012', '0013', '0014', '0015', '0016', '0017', 'X001', '001a', 'AA', 'aa']
  const p = await preview(id, owner, csv(codes.map((code) => code + ',Tên ' + code).join('\n')))
  await confirm(id, owner, p.id).then(json)
  const active = await open(owner, id, false),
    { sid, code } = active
  const rows = await lookup(code, '001').then(json)
  assert.equal(rows.length, 6)
  assert.deepEqual(rows[0], { id: '001', name: 'Tên 001' })
  assert.deepEqual(await lookup(code, '00').then(json), [])
  assert.deepEqual(await lookup(code, 'A', true).then(json), [{ id: 'A', name: 'Tên A' }])
  assert.deepEqual(await lookup(code, '001a').then(json), [{ id: '001a', name: 'Tên 001a' }])
  assert.equal((await lookup('invalid-test', '001')).status, 404)
  assert.equal((await publicCall('/join', { code })).status, 403)
  assert.equal(
    (await publicCall('/join', { code, mode: 'student', studentCode: '001', name: 'Tự khai' }))
      .status,
    400
  )
  assert.equal(
    (
      await publicCall('/join', {
        code,
        mode: 'student',
        studentCode: '001',
        memberId: randomUUID(),
      })
    ).status,
    400
  )
  assert.equal((await claim(code, 'missing')).status, 404)
  assert.equal((await claim(code, 'Aa')).status, 404)
  const exact = await claim(code, 'aa')
  assert.equal(exact.status, 201)
  assert.equal((await self(sid, proof(exact))).code, 'aa')
  const both = await Promise.all([claim(code, '001'), claim(code, '001')])
  assert.deepEqual(both.map((r) => r.status).sort(), [201, 409])
  const cred = proof(both.find((r) => r.ok)),
    who = await self(sid, cred)
  assert.equal(who.name, 'Tên 001')
  assert.equal(who.code, '001')
  assert.equal((await claim(code, '001', cred)).status, 201)
  assert.deepEqual(await self(sid, cred), who)
  assert.equal((await claim(code, '0011', cred)).status, 409)
  assert.equal((await claim(code, '001')).status, 409)
  assert.equal((await publicCall('/sessions/' + sid + '/views/guest')).status, 401)
  assert.equal(
    (await publicCall('/sessions/' + sid + '/slides/S2?role=guest', undefined, cred)).status,
    404
  )
  const changed = await preview(id, owner, csv('001,Đã đổi\n007,Mới'))
  await confirm(id, owner, changed.id).then(json)
  await teacherCall('/classes/' + id, { name: 'TEST tên mới' }, owner).then(json)
  assert.equal((await lookup(code, '001').then(json))[0].name, 'Tên 001')
  assert.deepEqual(await lookup(code, '007').then(json), [])
  const next = await open(owner, id),
    anonymous = proof(await publicCall('/join', { code: next.code }))
  assert.equal(await self(next.sid, anonymous), undefined)
  assert.equal((await claim(next.code, '001', anonymous)).status, 409)
  assert.equal((await lookup(next.code, '001').then(json))[0].name, 'Đã đổi')
  assert.equal((await claim(next.code, '007')).status, 201)
  assert.equal(
    (await publicCall('/sessions/' + next.sid + '/views/guest', undefined, cred)).status,
    401
  )
  const unbound = await open(owner, null)
  assert.equal((await lookup(unbound.code, '001')).status, 403)
  assert.equal((await claim(unbound.code, '001')).status, 403)
  assert.equal((await publicCall('/join', { code: unbound.code })).status, 201)
  await teacherCall(
    '/sessions/' + sid + '/commands',
    {
      kind: 'session.end',
      data: {},
      expectedControlVersion: active.view.controlVersion,
      requestId: randomUUID(),
    },
    owner
  ).then(json)
  assert.equal((await lookup(code, '001')).status, 410)
  assert.equal((await claim(code, '001', cred)).status, 410)
  let limited = false
  for (let i = 0; i <= 90; i++) {
    if ((await lookup(next.code, '007')).status === 429) {
      limited = true
      break
    }
  }
  assert.ok(limited)
})
