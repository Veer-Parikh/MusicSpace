import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { TEMPLATE_URL, adminQuery } from './database.ts'

const serverFolder = fileURLToPath(new URL('../..', import.meta.url))

/** Builds one empty, migrated database. Each test file then works in its own quick copy of it. */
export default async function setup(): Promise<void> {
  const name = new URL(TEMPLATE_URL).pathname.slice(1)
  const { rowCount } = await adminQuery(`SELECT 1 FROM pg_database WHERE datname = ${pg.escapeLiteral(name)}`)
  if (rowCount === 0) await adminQuery(`CREATE DATABASE ${pg.escapeIdentifier(name)}`)
  const prisma = join(dirname(createRequire(import.meta.url).resolve('prisma/package.json')), 'build/index.js')
  execFileSync(process.execPath, [prisma, 'migrate', 'deploy'], {
    cwd: serverFolder,
    env: { ...process.env, DATABASE_URL: TEMPLATE_URL },
    stdio: 'pipe',
  })
}
