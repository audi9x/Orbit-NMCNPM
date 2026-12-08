import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

export function rosterClient(env) {
  assert.equal(env.NODE_ENV, 'test')
  const teacher = env.TEACHER_ORIGIN,
    room = env.CLASS_ORIGIN
  async function request(origin, path, body, cookie, raw = false) {
    const headers = { Origin: origin }
    if (cookie) headers.Cookie = cookie
    if (body !== undefined)
      headers['Content-Type'] = raw ? 'application/octet-stream' : 'application/json'
    return fetch(origin + '/api' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers,
      body: raw ? body : JSON.stringify(body),
    })
  }
  const teacherCall = (...args) => request(teacher, ...args),
    publicCall = (...args) => request(room, ...args)
  const json = async (r) => {
    assert.ok(r.ok, 'HTTP ' + r.status + ' ' + new URL(r.url).pathname)
    return r.json()
  }
  const proof = (r) => {
    assert.ok(r.ok, 'Cookie HTTP ' + r.status)
    return r.headers.getSetCookie()[0].split(';')[0]
  }
  const login = async () =>
    proof(await teacherCall('/auth/login', { email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD }))
  const create = (owner, name) => teacherCall('/classes', { name }, owner).then(json)
  const preview = (id, owner, csv) =>
    teacherCall('/classes/' + id + '/imports?format=csv', Buffer.from(csv), owner, true).then(json)
  const confirm = (id, owner, pid) =>
    teacherCall('/classes/' + id + '/imports/' + pid + '/confirm', {}, owner)
  const members = async (id, owner) =>
    (await teacherCall('/classes/' + id, undefined, owner).then(json)).members
  async function open(owner, classId, allowGuests = true) {
    const { sid } = await teacherCall(
      '/presentations/ticketbox/sessions',
      { requestId: randomUUID(), classId, allowGuests },
      owner
    ).then(json)
    const view = await teacherCall('/sessions/' + sid + '/views/presenter', undefined, owner).then(
      json
    )
    return { sid, code: new URL(view.joinUrl).searchParams.get('j'), view }
  }
  const lookup = (code, prefix, exactOnly = false) =>
    publicCall('/join/lookup', { code, prefix, exactOnly })
  const claim = (code, studentCode, cookie) =>
    publicCall('/join', { code, mode: 'student', studentCode }, cookie)
  const self = (sid, cookie) =>
    publicCall('/sessions/' + sid + '/views/guest', undefined, cookie)
      .then(json)
      .then((r) => r.self)
  return {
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
  }
}
