// Starts the real server on a new, empty database, with made-up songs.
import { execFileSync, spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../apps/server', import.meta.url))
const require = createRequire(new URL('../apps/server/package.json', import.meta.url))
const { Client } = require('pg')

const NAME = 'musicspace_e2e'
const url = new URL(process.env.TEST_DATABASE_URL ?? 'postgresql://musicspace:musicspace@127.0.0.1:55433/musicspace_test')
url.pathname = '/postgres'
const client = new Client({ connectionString: url.href })
await client.connect()
await client.query(`DROP DATABASE IF EXISTS ${NAME} WITH (FORCE)`)
await client.query(`CREATE DATABASE ${NAME}`)
await client.end()
url.pathname = `/${NAME}`

const env = {
  ...process.env,
  NODE_ENV: 'test',
  LOG_LEVEL: 'warn',
  PORT: '4100',
  DATABASE_URL: url.href,
  SERVER_URL: 'http://localhost:4100',
  WEB_URL: 'http://localhost:3100',
  AUTH_SECRET: 'only-for-browser-tests-only-for-browser-tests',
  YOUTUBE_MODE: 'fake',
  SEARCHES_PER_PERSON: '50',
}
const run = (name, path) => require.resolve(`${name}/package.json`).replace(/package\.json$/, path)
execFileSync(process.execPath, [run('prisma', 'build/index.js'), 'migrate', 'deploy'], { cwd, env, stdio: 'ignore' })
const server = spawn(process.execPath, ['--import', 'tsx', 'src/main.ts'], { cwd, env, stdio: 'inherit' })
server.on('exit', (code) => process.exit(code ?? 0))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))
