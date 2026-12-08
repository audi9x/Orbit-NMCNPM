import { fork, spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { copyFile, mkdtemp, mkdir, readdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { join, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import pg from 'pg'
import { localDatabase } from './database.mjs'
import { confirmLocalPostgres } from './confirm-local-postgres.mjs'
import { migrate } from '../db/migrate.mjs'
import { seed } from '../db/seed.mjs'
import { verifyRestart } from '../tests/restart-session.mjs'
import {verifyRosterRestart} from '../tests/restart-roster.mjs'
import {exerciseDiscussion} from '../tests/restart-discussion.mjs'
import {quizRegression} from '../tests/quiz-live.mjs'

process.env.NODE_ENV = 'test'
for (const key of Object.keys(process.env)) {
  if (/^(?:HTTP_PROXY|HTTPS_PROXY|ALL_PROXY|NO_PROXY|NODE_USE_ENV_PROXY)$/i.test(key)) {
    delete process.env[key]
  }
}
async function freePort() {
  const socket = createServer()
  socket.listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  await new Promise((done) => socket.close(done))
  return port
}
async function run(args, env) {
  const child = spawn(process.execPath, args, {
    env,
    stdio: 'inherit',
    windowsHide: true,
  })
  const [code] = await once(child, 'exit')
  if (code !== 0) throw Error('Test process failed (' + code + ')')
}
let cluster, app
let appExit
async function startApi(env) {
  app = fork('apps/api/dist/main.js', [], {
    env,
    execArgv: env.GEMINI_MODEL === 'orbit-test-adapter' ? ['--require',resolve('tests/fixtures/gemini-rest.cjs')] : [],
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  })
  appExit = once(app, 'exit')
  let ready = false
  for (let i = 0; i < 100; i++) {
    if (app.exitCode !== null) throw Error('API exited before ready')
    if (
      await fetch(env.CLASS_ORIGIN + '/api/health').then(
        (r) => r.ok,
        () => false
      )
    ) {
      ready = true
      break
    }
    await sleep(100)
  }
  if (!ready) throw Error('API did not become ready')
}
async function stopApi() {
  if (app?.connected) app.send('shutdown')
  if (appExit) await appExit
}
try {
  await mkdir('.local/tests', { recursive: true })
  const dir = await mkdtemp(resolve('.local/tests/run-'))
  console.log('Đang khởi động PostgreSQL cho lần kiểm thử...')
  const dataDirectory = join(dir, 'pg')
  const databasePort = await freePort()
  cluster = await localDatabase(dataDirectory, databasePort, randomBytes(24).toString('hex'), false)
  await confirmLocalPostgres(cluster.url, dataDirectory, databasePort)
  console.log('Đã xác nhận PostgreSQL kiểm thử dùng đúng cluster tạm trên loopback.')
  if (process.argv[2] === 'upgrade') await verifyUpgrade(dir, cluster)
  else await verifyClassroom(dir, cluster)
} finally {
  await stopApi()
  if (cluster) await cluster.stop()
}

async function verifyUpgrade(dir, cluster) {
  const legacy = join(dir, 'legacy-migrations')
  await mkdir(legacy)
  for (const file of await readdir('db/migrations')) {
    if (/^0(?:0[1-9]|10)_.*\.sql$/.test(file))
      await copyFile(join('db/migrations', file), join(legacy, file))
  }
  await migrate(cluster.url, pathToFileURL(legacy + sep))
  await seed(cluster.url, 'upgrade-check@example.invalid', randomBytes(24).toString('hex'))
  const db = new pg.Client({ connectionString: cluster.url })
  await db.connect()
  try {
    const { rows: tables } = await db.query(
      "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'schema_migrations' ORDER BY tablename"
    )
    async function snapshot() {
      const data = {}
      for (const { tablename } of tables) {
        assert.match(tablename, /^[a-z_]+$/)
        const { rows } = await db.query(
          'SELECT to_jsonb(t)::text AS row FROM "' + tablename + '" t ORDER BY 1'
        )
        data[tablename] = rows.map(({ row }) => row)
      }
      return data
    }
    const old = await snapshot()
    assert.ok(old.users.length && old.presentations.length && old.slides.length)
    assert.equal((await db.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n, 10)
    await migrate(cluster.url)
    await migrate(cluster.url)
    assert.deepEqual(await snapshot(), old)
    assert.equal((await db.query('SELECT count(*)::int AS n FROM schema_migrations')).rows[0].n, 12)
    assert.equal((await db.query('SELECT count(*)::int AS n FROM slide_import_warnings')).rows[0].n, 0)
    console.log('PASS upgrade 010 → 012: ' + tables.length + ' original tables unchanged, ' +
      old.presentations.length + ' sample decks; checksums and repeated migration verified.')
  } finally { await db.end() }
}

async function verifyClassroom(dir, cluster) {
  const port = await freePort()
  const env = {
    ...process.env,
    PORT: String(port),
    BIND_HOST: '127.0.0.1',
    TEACHER_ORIGIN: 'http://localhost:' + port,
    CLASS_ORIGIN: 'http://127.0.0.1:' + port,
    DATABASE_URL: cluster.url,
    DEMO_EMAIL: 'classroom-test@example.invalid',
    DEMO_PASSWORD: randomBytes(24).toString('hex'),
  }
  console.log('Đang kiểm migration và seed trên DB cách ly...')
  await migrate(cluster.url)
  await migrate(cluster.url)
  await seed(cluster.url, env.DEMO_EMAIL, env.DEMO_PASSWORD)
  if (!['ux','followup'].includes(process.argv[2])) await seed(cluster.url, env.DEMO_EMAIL, env.DEMO_PASSWORD)
  const db = new pg.Client({ connectionString: cluster.url })
  await db.connect()
  try {
    console.log(
      'PostgreSQL ' +
        (await db.query('SHOW server_version')).rows[0].server_version
    )
  } finally {
    await db.end()
  }
  const capturePhase = process.argv[2]
  if (capturePhase === 'gemini-count') {
    env.GEMINI_API_KEY = randomBytes(12).toString('hex')
    env.GEMINI_MODEL = 'orbit-test-adapter'
    env.ORBIT_TEST_SLIDE_COUNTS = '5,4,6,4,1,21'
  }
  if (!capturePhase||capturePhase==='ux'||capturePhase.startsWith('content')){
    env.GEMINI_API_KEY=randomBytes(12).toString('hex'); env.GEMINI_MODEL='orbit-test-adapter'
    env.ORBIT_TEST_PPTX=join(dir,'orbit.pptx')
    const python=process.env.PPTX_PYTHON||resolve(process.platform==='win32'?'.tools/pptx/Scripts/python.exe':'.tools/pptx/bin/python')
    execFileSync(python,['tests/fixtures/content-deck.py',env.ORBIT_TEST_PPTX],{windowsHide:true})
    execFileSync(python,['-B','tests/pptx-conversion.py',env.ORBIT_TEST_PPTX],{stdio:'inherit',windowsHide:true})
  }
  await startApi(env)
  if (capturePhase && !['authoring','roster','roster-api','discussion','discussion-api','quiz','quiz-api','content','content-api','content-browser','gemini-count','classroom-load','ux','followup','quiz-roster-guest'].includes(capturePhase))
    throw Error('Unknown verification suite')
  if(!capturePhase||capturePhase.startsWith('discussion')){
    await exerciseDiscussion(env,async()=>{await stopApi();await startApi(env)})
    console.log('PASS · PostgreSQL, quyền Chat/Hỏi riêng/Projector, moderation, emoji, replay và restart Nest.')
  }
  if(!capturePhase||capturePhase==='roster'){
    await run(['--test','tests/roster-import.test.mjs','tests/roster-api.test.mjs'],env)
    await verifyRosterRestart(env,async()=>{await stopApi();await startApi(env)})
  }
  if(!capturePhase||capturePhase.startsWith('quiz')){
    await run(['--test','tests/quiz-ranking.test.mjs'],env)
    await quizRegression(env,async()=>{await stopApi();await startApi(env)})
    console.log('PASS · Quiz, PostgreSQL, restart, phân quyền, thống kê và Excel.')
  }
  if(!capturePhase||['content','content-api'].includes(capturePhase))await run(['--test','tests/ai-templates.test.mjs','tests/content-api.test.mjs'],env)
  if(capturePhase==='gemini-count'){
    await run(['--test','tests/ai-templates.test.mjs'],env)
    await run(['--test','--test-name-pattern=Gemini phân loại','tests/content-api.test.mjs'],env)
    await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','content.spec.mjs','--grep','FR-02'],env)
  }else if(capturePhase==='quiz-roster-guest'){
    await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','roster-flow.spec.mjs','discussion.spec.mjs'],env)
    // The API regression deliberately exhausts the lookup rate limit.
    await run(['--test','tests/roster-import.test.mjs','tests/roster-api.test.mjs'],env)
  }else if(capturePhase==='followup'){
    await run(['--test','tests/authoring-api.test.mjs'],env)
    await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','classroom.spec.mjs','discussion.spec.mjs','quiz.spec.mjs'],env)
  }else if(capturePhase==='ux'){
    const specs=['classroom','editor','approved-decks','discussion','quiz','roster-flow','roster-field','content','desktop-responsive']
    const requested=process.argv.slice(3)
    if(requested.some(name=>!specs.includes(name))) throw Error('Unknown UX spec')
    if(!requested.length){
      await run(['--test','tests/authoring-model.test.mjs','tests/authoring-api.test.mjs','tests/quiz-ranking.test.mjs'],env)
      await exerciseDiscussion(env,async()=>{await stopApi();await startApi(env)})
      await quizRegression(env,async()=>{await stopApi();await startApi(env)})
    }
    await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs',
      ...(requested.length ? requested : specs).map(name=>name+'.spec.mjs')],env)
  }else if(capturePhase==='classroom-load'){
    const {classroomLoad}=await import('../tests/classroom-load.mjs')
    await classroomLoad(env)
  }else if(capturePhase?.startsWith('content')){
    if(capturePhase==='content'){
      await run(['--test','tests/authoring-api.test.mjs','tests/api.test.mjs','tests/quiz-ranking.test.mjs'],env)
      await quizRegression(env,async()=>{await stopApi();await startApi(env)})
      await exerciseDiscussion(env,async()=>{await stopApi();await startApi(env)})
    }
    if(capturePhase!=='content-api')await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','content.spec.mjs'],env)
  }else if(capturePhase==='quiz'||capturePhase==='quiz-api'){
    if(capturePhase==='quiz'){
      await run(['--test','tests/api.test.mjs','tests/authoring-model.test.mjs','tests/roster-import.test.mjs'],env)
      await exerciseDiscussion(env,async()=>{await stopApi();await startApi(env)})
      await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','quiz.spec.mjs','discussion.spec.mjs','editor.spec.mjs'],env)
    }
  }else if(capturePhase==='discussion'||capturePhase==='discussion-api'){
    if(capturePhase==='discussion'){
      await run(['--test','tests/api.test.mjs'],env)
      await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','discussion.spec.mjs','classroom.spec.mjs'],env)
    }
  }else if(capturePhase==='roster-api'){
    await run(['--test','tests/roster-api.test.mjs'],env)
  }else if(capturePhase==='roster'){
    await run(['--test','tests/api.test.mjs','tests/slides.test.mjs','tests/authoring-model.test.mjs'],env)
    await run(['--test','tests/authoring-api.test.mjs'],env)
    await run(['node_modules/@playwright/test/cli.js','test','--config=tests/playwright.config.mjs','roster-flow.spec.mjs','roster-field.spec.mjs','classroom.spec.mjs','editor.spec.mjs'],env)
  } else if (capturePhase === 'authoring') {
    await run(
      [
        '--test',
        'tests/slides.test.mjs',
        'tests/authoring-model.test.mjs',
        'tests/design-seed.test.mjs',
        'tests/api.test.mjs',
      ],
      env
    )
    await run(['--test', 'tests/authoring-api.test.mjs'], env)
    await run(
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--config=tests/playwright.config.mjs',
        'editor.spec.mjs',
        'approved-decks.spec.mjs',
      ],
      env
    )
  } else {
    // This regression temporarily rotates the isolated demo account and restores it before the classroom tests.
    await run(['--test', 'tests/demo-account.test.mjs'], env)
    await run(
      [
        '--test',
        'tests/slides.test.mjs',
        'tests/api.test.mjs',
        'tests/design-seed.test.mjs',
      ],
      env
    )
    await verifyRestart(env, async () => {
      await stopApi()
      await startApi(env)
    })
    await run(
      [
        '--test',
        'tests/authoring-model.test.mjs',
        'tests/authoring-api.test.mjs',
      ],
      env
    )
    await run(
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--config=tests/playwright.config.mjs',
        '--grep-invert',
        'FR-02',
      ],
      env
    )
    await stopApi()
    const slideCountEnv = { ...env, ORBIT_TEST_SLIDE_COUNTS: '5,4,6,4,1,21' }
    await startApi(slideCountEnv)
    await run(
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--config=tests/playwright.config.mjs',
        'content.spec.mjs',
        '--grep',
        'FR-02',
      ],
      slideCountEnv
    )
  }
}
