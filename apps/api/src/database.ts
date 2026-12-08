import { Injectable, OnModuleDestroy } from '@nestjs/common'
import { Pool, PoolClient } from 'pg'

@Injectable()
export class Database implements OnModuleDestroy {
  readonly pool: Pool

  constructor() {
    if (!process.env.DATABASE_URL) throw Error('DATABASE_URL is required')
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 25,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      statement_timeout: 15000,
    })
  }

  async transaction<T>(fn: (c: PoolClient) => Promise<T>, readOnly = false): Promise<T> {
    const client = await this.pool.connect()
    try {
      await client.query(readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN')
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  async onModuleDestroy() {
    await this.pool.end()
  }
}
