// Starts everything for development: the database, the server and the web app.
import { execSync, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const server = fileURLToPath(new URL('../apps/server/', import.meta.url))
const web = fileURLToPath(new URL('../apps/web/', import.meta.url))
const run = (command, cwd = root) => execSync(command, { cwd, stdio: 'inherit' })

if (!existsSync(`${server}.env`)) {
  const example = readFileSync(`${server}.env.example`, 'utf8')
  writeFileSync(`${server}.env`, example.replace(/^AUTH_SECRET=.*$/m, `AUTH_SECRET=${randomBytes(32).toString('base64')}`))
  console.log('Created apps/server/.env. Add a YouTube API key there to turn on search.')
}

try {
  run('docker compose up -d --wait db')
} catch {
  console.error('\nThe database did not start. Is Docker running?')
  process.exit(1)
}
run('npx prisma generate', server)
run('npx prisma migrate deploy', server)

// Both print to this terminal. When one stops, so does the other.
const start = (folder, tool, args) =>
  spawn(process.execPath, [createRequire(`${folder}package.json`).resolve(tool), ...args], { cwd: folder, stdio: 'inherit' })
const apps = [start(server, 'tsx/cli', ['watch', '--env-file=.env', 'src/main.ts']), start(web, 'next/dist/bin/next', ['dev', '-p', '3000'])]
for (const app of apps) {
  app.on('exit', (code) => {
    for (const other of apps) other.kill()
    process.exitCode ||= code ?? 0
  })
}
