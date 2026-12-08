import { realpath } from 'node:fs/promises'
import { resolve } from 'node:path'
import pg from 'pg'

export async function confirmLocalPostgres(url, dataDirectory, port) {
  const endpoint = new URL(url)
  if (endpoint.protocol !== 'postgresql:' || endpoint.hostname !== '127.0.0.1' ||
      Number(endpoint.port) !== port || endpoint.pathname !== '/postgres' || endpoint.search) {
    throw Error('Expected the isolated PostgreSQL endpoint.')
  }
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 })
  try {
    await client.connect()
    const { rows: [server] } = await client.query(
      "SELECT host(inet_server_addr()) AS ip, inet_server_port() AS port, " +
      "current_setting('data_directory') AS directory, current_setting('server_version') AS version"
    )
    const actual = resolve(await realpath(server.directory))
    const expected = resolve(await realpath(dataDirectory))
    if (server.ip !== '127.0.0.1' || server.port !== port || actual !== expected) {
      throw Error('PostgreSQL endpoint or data directory does not match the isolated cluster.')
    }
    return server.version
  } finally {
    await client.end()
  }
}
