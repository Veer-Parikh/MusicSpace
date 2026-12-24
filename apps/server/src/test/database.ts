import { randomUUID } from 'node:crypto'
import pg from 'pg'

/** Start it with `docker compose up -d --wait db-test`. */
export const TEMPLATE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://musicspace:musicspace@127.0.0.1:55433/musicspace_test'

const withDatabase = (name: string): string => {
  const url = new URL(TEMPLATE_URL)
  url.pathname = `/${name}`
  return url.href
}

export async function adminQuery(sql: string): Promise<pg.QueryResult> {
  const client = new pg.Client({ connectionString: withDatabase('postgres') })
  await client.connect()
  try {
    return await client.query(sql)
  } finally {
    await client.end()
  }
}

export async function createTestDatabase(): Promise<{ url: string; drop(): Promise<void> }> {
  const template = new URL(TEMPLATE_URL).pathname.slice(1)
  const name = `${template}_${randomUUID().slice(0, 8)}`
  await adminQuery(`CREATE DATABASE ${pg.escapeIdentifier(name)} TEMPLATE ${pg.escapeIdentifier(template)}`)
  return {
    url: withDatabase(name),
    drop: async () => {
      await adminQuery(`DROP DATABASE ${pg.escapeIdentifier(name)} WITH (FORCE)`)
    },
  }
}
