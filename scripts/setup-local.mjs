import { access, readFile, writeFile } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'

if (process.env.NODE_ENV && process.env.NODE_ENV !== 'development')
  throw Error('setup:local requires a development environment.')

async function readOptional(path) {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

const existing = await readOptional('.env')
if (existing !== undefined) {
  const config = parseEnv(existing)
  if (config.NODE_ENV && config.NODE_ENV !== 'development')
    throw Error('The existing .env is not configured for development.')
  if (!config.DEMO_EMAIL || !config.DEMO_PASSWORD)
    throw Error('Điền DEMO_EMAIL và DEMO_PASSWORD trong .env để chạy Presenter.')
  if (!config.DATABASE_URL && !config.LOCAL_PG_PASSWORD)
    throw Error('Thiếu LOCAL_PG_PASSWORD trong .env. Dùng mật khẩu của cụm PostgreSQL hiện có.')
  console.log('Đã kiểm tra .env cho môi trường DEV.')
} else {
  // A fresh secret would lock the application out of an existing cluster.
  const hasDatabase = await access('.local/pgdata/PG_VERSION').then(
    () => true,
    (error) => {
      if (error.code !== 'ENOENT') throw error
      return false
    }
  )
  if (hasDatabase)
    throw Error('Đã có PostgreSQL local. Khôi phục .env với LOCAL_PG_PASSWORD của cụm này.')
  const preset = (await readOptional('.env.development.local'))?.trim()
  if (
    !preset ||
    Object.keys(parseEnv(preset)).join() !== 'DEMO_PASSWORD' ||
    !parseEnv(preset).DEMO_PASSWORD
  )
    throw Error('Đặt DEMO_PASSWORD trong tệp riêng .env.development.local để khởi tạo DEV.')
  const template = await readFile(new URL('../.env.example', import.meta.url), 'utf8')
  const body = template
    .replace(/^DEMO_PASSWORD=[^\r\n]*/m, () => preset)
    .replace(
      /^LOCAL_PG_PASSWORD=[^\r\n]*/m,
      () => 'LOCAL_PG_PASSWORD=' + randomBytes(32).toString('hex')
    )
  await writeFile('.env', body, { flag: 'wx', mode: 0o600 })
  console.log('Đã tạo .env với tài khoản Presenter DEV và kết nối PostgreSQL riêng.')
}
