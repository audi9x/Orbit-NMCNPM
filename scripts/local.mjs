import { fork } from 'node:child_process'
import { once } from 'node:events'
import { localDatabase } from './database.mjs'
import { migrate } from '../db/migrate.mjs'
import { seed } from '../db/seed.mjs'

try {
  process.loadEnvFile('.env')
} catch (e) {
  if (e.code !== 'ENOENT') throw e
}
process.env.NODE_ENV ??= 'development'
if (process.env.NODE_ENV !== 'development')
  throw Error('The local DEV runner requires NODE_ENV=development.')
let cluster
let child
try {
  if (!process.env.DATABASE_URL) {
    cluster = await localDatabase(
      '.local/pgdata',
      Number(process.env.LOCAL_PG_PORT),
      process.env.LOCAL_PG_PASSWORD,
      true
    )
    process.env.DATABASE_URL = cluster.url
  }
  await migrate(process.env.DATABASE_URL)
  if (!process.argv.includes('--no-seed'))
    await seed(process.env.DATABASE_URL, process.env.DEMO_EMAIL, process.env.DEMO_PASSWORD)
  child = fork('apps/api/dist/main.js', [], { stdio: ['inherit', 'inherit', 'inherit', 'ipc'] })
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.on(signal, () => {
      if (child?.connected) child.send('shutdown')
    })
  const [code] = await once(child, 'exit')
  process.exitCode = code ?? 1
} finally {
  if (cluster) await cluster.stop()
}
