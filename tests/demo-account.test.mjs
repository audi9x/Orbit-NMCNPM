import test from 'node:test'
import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseEnv, promisify } from 'node:util'
import pg from 'pg'
import { seed } from '../db/seed.mjs'
import { Identity } from '../apps/api/dist/identity.js'
import { Database } from '../apps/api/dist/database.js'

const execute = promisify(execFile)
const { DATABASE_URL, DEMO_EMAIL, DEMO_PASSWORD, TEACHER_ORIGIN } = process.env
if (process.env.NODE_ENV !== 'test' || DEMO_EMAIL !== 'classroom-test@example.invalid')
  throw Error('Run the demo account regression through the isolated Feature 001 test runner.')

async function request(path, body, cookie) {
  const headers = { Origin: TEACHER_ORIGIN }
  if (cookie) headers.Cookie = cookie
  if (body) headers['Content-Type'] = 'application/json'
  return fetch(TEACHER_ORIGIN + '/api' + path, {
    method: body ? 'POST' : 'GET',
    headers,
    body: body && JSON.stringify(body),
  })
}

const login = (email, password) => request('/auth/login', { email, password })
const cookieFrom = (response) => response.headers.getSetCookie()[0].split(';')[0]
const account = async (db) =>
  (await db.query('SELECT user_id,email,password_hash FROM users WHERE user_id=$1', ['demo-owner']))
    .rows[0]

test('DEV seed synchronizes an existing owner, preserves the lecture and verifies credentials', async () => {
  const db = new pg.Client({ connectionString: DATABASE_URL })
  await db.connect()
  const email = 'instructor@example.invalid'
  const password = String(randomInt(100000, 1000000))
  try {
    const before = await account(db)
    const original = await login(DEMO_EMAIL, DEMO_PASSWORD)
    assert.equal(original.status, 200)
    const lecture = await request(
      '/presentations/ticketbox/sessions',
      { requestId: randomUUID() },
      cookieFrom(original)
    )
    assert.equal(lecture.status, 201)
    const { sid } = await lecture.json()

    process.env.NODE_ENV = 'development'
    await seed(DATABASE_URL, ' ' + email.toUpperCase() + ' ', password)
    const updated = await account(db)
    assert.equal(updated.user_id, before.user_id)
    assert.equal(updated.email, email)
    assert.ok(updated.password_hash !== before.password_hash, 'Old hash must rotate')
    await Promise.all([seed(DATABASE_URL, email, password), seed(DATABASE_URL, email, password)])
    assert.ok(
      (await account(db)).password_hash === updated.password_hash,
      'An unchanged password keeps its hash'
    )

    assert.equal((await login(DEMO_EMAIL, DEMO_PASSWORD)).status, 401)
    const rejected = await login(email, DEMO_PASSWORD)
    assert.equal(rejected.status, 401)
    assert.equal((await rejected.json()).message, 'INVALID_LOGIN')
    const accepted = await login(email, password)
    assert.equal(accepted.status, 200)
    const view = await request(
      '/sessions/' + sid + '/views/presenter',
      undefined,
      cookieFrom(accepted)
    )
    assert.equal(view.status, 200)
    assert.equal((await view.json()).currentSlideId, 'S1')
  } finally {
    process.env.NODE_ENV = 'test'
    try {
      await seed(DATABASE_URL, DEMO_EMAIL, DEMO_PASSWORD)
    } finally {
      await db.end()
    }
  }
})

test('A DEV email collision leaves both existing account records intact', async () => {
  const db = new pg.Client({ connectionString: DATABASE_URL })
  await db.connect()
  const email = 'other-presenter@example.invalid'
  try {
    const before = await account(db)
    await db.query('INSERT INTO users (user_id,email,password_hash) VALUES ($1,$2,$3)', [
      'other-test-owner',
      email,
      before.password_hash,
    ])
    await assert.rejects(seed(DATABASE_URL, email, randomUUID()), /belongs to a different account/)
    const other = (
      await db.query('SELECT email,password_hash FROM users WHERE user_id=$1', ['other-test-owner'])
    ).rows[0]
    const after = await account(db)
    assert.equal(after.email, before.email)
    assert.equal(other.email, email)
    assert.ok(
      other.password_hash === before.password_hash && after.password_hash === before.password_hash
    )
  } finally {
    await db.end()
  }
})

test('Production and unspecified environments refuse the demo seed before any write', async () => {
  const db = new pg.Client({ connectionString: DATABASE_URL })
  await db.connect()
  try {
    const before = await account(db)
    for (const mode of ['production', undefined]) {
      const env = { ...process.env, DEMO_EMAIL: 'instructor@example.invalid', DEMO_PASSWORD: randomUUID() }
      if (mode) env.NODE_ENV = mode
      else delete env.NODE_ENV
      await assert.rejects(
        execute(process.execPath, ['db/seed.mjs'], { env, windowsHide: true }),
        (error) =>
          error.code === 1 && error.stderr.includes('Demo seed requires NODE_ENV=development')
      )
    }
    const after = await account(db)
    assert.equal(after.email, before.email)
    assert.ok(after.password_hash === before.password_hash)
    const created = await db.query('SELECT 1 FROM users WHERE email=$1', ['instructor@example.invalid'])
    assert.equal(created.rowCount, 0)
  } finally {
    await db.end()
  }
})

test('Production rejects an imported DEV owner and its existing session but accepts a regular teacher', async () => {
  const db = new Database()
  const identity = new Identity(db)
  const requestWith = (token) => ({
    headers: { host: new URL(TEACHER_ORIGIN).host, cookie: 'presenter=' + token },
  })
  const regularEmail = 'regular-teacher@example.invalid'
  try {
    const devToken = await identity.login(DEMO_EMAIL, DEMO_PASSWORD)
    assert.equal(await identity.teacher(requestWith(devToken)), 'demo-owner')
    await db.pool.query(
      'INSERT INTO users (user_id,email,password_hash) SELECT $1,$2,password_hash FROM users WHERE user_id=$3',
      ['regular-teacher', regularEmail, 'demo-owner']
    )
    process.env.NODE_ENV = 'production'
    const unauthenticated = (error) => error.getStatus?.() === 401
    await assert.rejects(identity.login(DEMO_EMAIL, DEMO_PASSWORD), unauthenticated)
    await assert.rejects(identity.teacher(requestWith(devToken)), unauthenticated)
    const regularToken = await identity.login(regularEmail, DEMO_PASSWORD)
    assert.equal(await identity.teacher(requestWith(regularToken)), 'regular-teacher')
  } finally {
    process.env.NODE_ENV = 'test'
    await db.onModuleDestroy()
  }
})

test('setup:local reuses the private DEV password and preserves an existing .env', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'nmcnpm-dev-setup-'))
  const env = { ...process.env, NODE_ENV: 'development' }
  const file = join(dir, '.env')
  const password = String(randomInt(100000, 1000000))
  try {
    await writeFile(join(dir, '.env.development.local'), 'DEMO_PASSWORD=' + password + '\n', {
      mode: 0o600,
    })
    const setup = () =>
      execute(process.execPath, [resolve('scripts/setup-local.mjs')], {
        cwd: dir,
        env,
        windowsHide: true,
      })
    await setup()
    const first = await readFile(file, 'utf8')
    const cfg = parseEnv(first)
    assert.equal(cfg.NODE_ENV, 'development')
    assert.equal(cfg.DEMO_EMAIL, 'instructor@example.invalid')
    assert.ok(
      cfg.DEMO_PASSWORD === password && cfg.LOCAL_PG_PASSWORD && cfg.LOCAL_PG_PASSWORD !== password
    )
    await setup()
    assert.ok((await readFile(file, 'utf8')) === first)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
