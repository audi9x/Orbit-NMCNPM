import { readdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import pg from 'pg'

export async function migrate(url, folder = new URL('./migrations/', import.meta.url)) {
  if (!url) throw Error('DATABASE_URL is required')
  const db = new pg.Client({ connectionString: url })
  await db.connect()
  try {
    await db.query('BEGIN')
    await db.query('SELECT pg_advisory_xact_lock(58051001)')
    await db.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations(name text PRIMARY KEY, sha256 text NOT NULL)'
    )
    for (const file of (await readdir(folder)).filter((n) => n.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(file, folder), 'utf8')
      const hash = createHash('sha256').update(sql).digest('hex')
      const found = await db.query('SELECT sha256 FROM schema_migrations WHERE name=$1', [file])
      if (found.rowCount) {
        if (found.rows[0].sha256 !== hash) throw Error('Applied migration was modified: ' + file)
        continue
      }
      await db.query(sql)
      await db.query('INSERT INTO schema_migrations VALUES ($1,$2)', [file, hash])
    }
    await db.query('COMMIT')
  } catch (error) {
    await db.query('ROLLBACK')
    throw error
  } finally {
    await db.end()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await migrate(process.env.DATABASE_URL)
