import { access, mkdir, mkdtemp, rm, rmdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execute = promisify(execFile)
export function localDatabaseUrl(port, password) {
  if (!Number.isInteger(port) || port <= 0 || port > 65535 || !password)
    throw Error('Cấu hình PostgreSQL local thiếu hoặc sai.')
  return (
    'postgresql://postgres:' + encodeURIComponent(password) + '@127.0.0.1:' + port + '/postgres'
  )
}

export async function localDatabase(directory, port, password, persistent) {
  const url = localDatabaseUrl(port, password)
  const data = resolve(directory)
  await mkdir(data, { recursive: true })
  const platform = process.platform === 'win32' ? 'windows' : process.platform
  const { initdb, pg_ctl } = await import('@embedded-postgres/' + platform + '-' + process.arch)
  const existing = await access(join(data, 'PG_VERSION')).then(
    () => true,
    () => false
  )
  if (!existing) {
    const secretDir = await mkdtemp(join(dirname(data), 'init-'))
    const passwordFile = join(secretDir, 'password')
    try {
      await writeFile(passwordFile, password + '\n', { flag: 'wx', mode: 0o600 })
      await execute(
        initdb,
        [
          '-D',
          data,
          '--auth=scram-sha-256',
          '--username=postgres',
          '--pwfile=' + passwordFile,
          '--encoding=UTF8',
          '--locale=C',
        ],
        { windowsHide: true, timeout: 60000 }
      )
    } finally {
      await unlink(passwordFile).catch((error) => {
        if (error.code !== 'ENOENT') throw error
      })
      await rmdir(secretDir)
    }
  }
  // pg_ctl waits for the server readiness file and stops cleanly on Windows as well as Unix.
  const log = join(dirname(data), 'postgres.log')
  await execute(
    pg_ctl,
    ['-D', data, '-w', '-t', '45', '-l', log, '-o', '-h 127.0.0.1 -p ' + port, 'start'],
    { windowsHide: true, timeout: 55000 }
  )
  async function stop() {
    await execute(pg_ctl, ['-D', data, '-m', 'fast', '-w', '-t', '30', 'stop'], {
      windowsHide: true,
      timeout: 40000,
    })
    if (!persistent) await rm(data, { recursive: true, force: true })
  }
  return { url, stop }
}
