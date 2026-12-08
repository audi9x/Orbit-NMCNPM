import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

process.env.TEACHER_ORIGIN ??= 'http://localhost:4100'
process.env.CLASS_ORIGIN ??= 'http://127.0.0.1:4100'

const { access, bearer, cookie, hash, slideId, token, uuid } = await import(
  '../apps/api/dist/config.js'
)
const { Identity } = await import('../apps/api/dist/identity.js')
const { ClassroomHttp } = await import('../apps/api/dist/http.js')

function reqOf(headers = {}) {
  return { headers }
}

test('access, cookie, bearer, uuid and slideId enforce dual-origin and format boundaries', () => {
  assert.doesNotThrow(() =>
    access(reqOf({ host: 'localhost:4100', origin: 'http://localhost:4100' }), 'teacher', true)
  )
  assert.doesNotThrow(() => access(reqOf({ host: '127.0.0.1:4100' }), 'class', false))
  assert.throws(() => access(reqOf({ host: '127.0.0.1:4100' }), 'teacher', false), /WRONG_HOST/)
  assert.throws(
    () => access(reqOf({ host: 'localhost:4100' }), 'teacher', true),
    /WRONG_ORIGIN/
  )
  assert.throws(
    () =>
      access(
        reqOf({ host: 'localhost:4100', origin: 'http://127.0.0.1:4100' }),
        'teacher',
        false
      ),
    /WRONG_ORIGIN/
  )

  assert.equal(
    cookie(reqOf({ cookie: 'presenter=; other=1; presenter=valid_token_123' }), 'presenter'),
    'valid_token_123'
  )
  assert.equal(cookie(reqOf({ cookie: 'presenter=   ; guest=abc' }), 'presenter'), '')
  assert.equal(cookie(reqOf(), 'presenter'), '')

  const validBearer = token()
  assert.equal(validBearer.length, 43)
  assert.equal(bearer(reqOf({ authorization: 'Bearer ' + validBearer })), validBearer)
  assert.equal(bearer(reqOf({ authorization: 'Bearer short' })), '')
  assert.equal(bearer(reqOf({ authorization: 'Basic ' + validBearer })), '')

  const validId = randomUUID()
  assert.equal(uuid(validId), validId)
  assert.throws(() => uuid('not-a-uuid'), /INVALID_ID/)
  assert.throws(() => uuid(123), /INVALID_ID/)

  assert.equal(slideId('slide_01-A'), 'slide_01-A')
  assert.throws(() => slideId('bad\0id'), /INVALID_SLIDE/)
  assert.throws(() => slideId(''), /INVALID_SLIDE/)
})

test('Identity skips SQL queries when presenter cookie, ticket or projector token is missing or malformed', async () => {
  const queries = []
  const pool = {
    query: async (sql, params) => {
      queries.push({ sql, params })
      return { rows: [], rowCount: 0 }
    },
  }
  const db = {
    pool,
    transaction: async (fn) => fn(pool),
  }
  const identity = new Identity(db)
  const sid = randomUUID()

  await assert.rejects(
    identity.teacher(reqOf({ host: 'localhost:4100', cookie: 'presenter=' })),
    (err) => err.status === 401 && err.message === 'LOGIN_REQUIRED'
  )
  assert.equal(queries.length, 0)

  for (const badTicket of ['', '   ', null, 42, 'x'.repeat(101)]) {
    await assert.rejects(
      identity.exchange(badTicket),
      (err) => err.status === 400
    )
  }
  assert.equal(queries.length, 0)

  const classReq = reqOf({ host: '127.0.0.1:4100' })
  for (const badScreenToken of [undefined, '', 'short-token', { bad: true }, 12345, null]) {
    await assert.rejects(
      identity.viewer(pool, classReq, sid, 'projector', 'owner-1', badScreenToken),
      (err) => err.status === 401
    )
  }
  assert.equal(queries.length, 0)

  const validFormatUnknown = token()
  await assert.rejects(
    identity.viewer(pool, classReq, sid, 'projector', 'owner-1', validFormatUnknown),
    (err) => err.status === 404
  )
  assert.equal(queries.length, 1)
  assert.deepEqual(queries[0].params, [sid, hash(validFormatUnknown)])

  const grantId = randomUUID()
  const expiresAt = new Date(Date.now() + 60_000)
  pool.query = async (sql, params) => {
    queries.push({ sql, params })
    return { rows: [{ key: grantId, expires_at: expiresAt }], rowCount: 1 }
  }
  const resolved = await identity.viewer(
    pool,
    reqOf({ host: '127.0.0.1:4100', authorization: 'Bearer ' + validFormatUnknown }),
    sid,
    'projector',
    'owner-1'
  )
  assert.deepEqual(resolved, {
    role: 'projector',
    key: grantId,
    expiresAt: expiresAt.getTime(),
  })
})

test('ClassroomHttp.logout clears cookie without revoking empty token hash and revokes valid presenter cookie', async () => {
  const revoked = []
  const identity = {
    revoke: async (tokenHash) => {
      revoked.push(tokenHash)
    },
  }
  const controller = new ClassroomHttp({}, identity, {})
  const cleared = []
  const res = {
    clearCookie: (name, opts) => {
      cleared.push({ name, opts })
    },
  }

  const emptyOut = await controller.logout(
    reqOf({ host: 'localhost:4100', origin: 'http://localhost:4100', cookie: 'presenter=' }),
    res
  )
  assert.deepEqual(emptyOut, { ok: true })
  assert.equal(revoked.length, 0)
  assert.equal(cleared.length, 1)
  assert.equal(cleared[0].name, 'presenter')

  const rawToken = token()
  const activeOut = await controller.logout(
    reqOf({
      host: 'localhost:4100',
      origin: 'http://localhost:4100',
      cookie: 'presenter=; presenter=' + rawToken,
    }),
    res
  )
  assert.deepEqual(activeOut, { ok: true })
  assert.deepEqual(revoked, [hash(rawToken)])
  assert.equal(cleared.length, 2)
})