import assert from 'node:assert/strict'
import { rosterClient } from './roster-client.mjs'
import {io} from 'socket.io-client'

export async function verifyRosterRestart(env, restart) {
  const {
    teacherCall,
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
  } = rosterClient(env)
  const owner = await login(),
    { id } = await create(owner, 'TEST restart roster')
  const csv = (name, extra = '') => 'MSSV,Họ tên\n000A,' + name + extra
  async function importFile(data) {
    const p = await preview(id, owner, data)
    return confirm(id, owner, p.id).then(json)
  }
  await importFile(csv('Tên lúc mở'))
  const member = (await members(id, owner))[0],
    active = await open(owner, id, false)
  const cookie = proof(await claim(active.code, '000A')),
    identity = await self(active.sid, cookie)
  await importFile(csv('Tên sau khi mở', '\n000B,Thành viên mới'))
  await teacherCall('/classes/' + id, { name: 'TEST đổi tên lớp' }, owner).then(json)
  await restart()
  const current = await members(id, owner)
  assert.equal(current[0].id, member.id)
  assert.equal(current[0].name, 'Tên sau khi mở')
  assert.deepEqual(await self(active.sid, cookie), identity)
  const socket=io(env.CLASS_ORIGIN,{transports:['websocket'],reconnection:false,extraHeaders:{Origin:env.CLASS_ORIGIN,Cookie:cookie}})
  try {
    const reply=await socket.timeout(6000).emitWithAck('subscribe',{sid:active.sid,role:'guest'})
    assert.equal(reply.ok,true)
    assert.deepEqual(reply.snapshot.self,identity)
  }finally{socket.disconnect()}
  assert.equal((await claim(active.code, '000A', cookie)).status, 201)
  assert.equal((await claim(active.code, '000A')).status, 409)
  assert.deepEqual(await lookup(active.code, '000').then(json), [
    { id: '000A', name: 'Tên lúc mở' },
  ])
  assert.equal((await claim(active.code, '000B')).status, 404)
  const next = await open(owner, id, false)
  assert.equal(next.view.className, 'TEST đổi tên lớp')
  assert.equal((await lookup(next.code, '000').then(json)).length, 2)
  assert.equal((await self(next.sid, proof(await claim(next.code, '000A')))).name, 'Tên sau khi mở')
  console.log(
    'PASS · Nest đã restart trên cùng PostgreSQL: lớp, member ID, roster phiên cũ/mới, cookie và participant.'
  )
}
