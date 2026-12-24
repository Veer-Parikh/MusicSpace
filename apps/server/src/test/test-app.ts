import type { AddressInfo } from 'node:net'
import { pino } from 'pino'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { createApp, type App, type Overrides } from '../app.ts'
import { loadConfig } from '../core/config.ts'
import { createFakeSource } from '../modules/catalog/fake-source.ts'
import { createTestDatabase } from './database.ts'
import { Person, Tab, WEB_URL } from './person.ts'

export interface TestApp {
  app: App
  /** Milliseconds added to the real time, to skip ahead. */
  skip(ms: number): void
  resets: { to: string; url: string }[]
  person(): Person
  host(name?: string): Promise<Person>
  guest(code: string, name: string): Promise<Person>
}

/** Starts the whole server on a database of its own for the tests in one file. */
export function useTestApp(settings: Record<string, string> = {}, overrides: Overrides = {}): TestApp {
  let app: App
  let url = ''
  let ahead = 0
  let hosts = 0
  let drop: () => Promise<void> = async () => undefined
  const resets: TestApp['resets'] = []

  beforeAll(async () => {
    const database = await createTestDatabase()
    drop = database.drop
    const config = loadConfig({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      DATABASE_URL: database.url,
      SERVER_URL: 'http://server.test',
      WEB_URL,
      AUTH_SECRET: 'only-for-tests-only-for-tests-only-for-tests',
      ...settings,
    })
    app = await createApp(config, {
      logger: pino({ level: process.env.TEST_LOG ?? 'silent' }),
      source: createFakeSource(),
      mailer: { sendPasswordReset: async (to, resetUrl) => void resets.push({ to, url: resetUrl }) },
      now: () => Date.now() + ahead,
      ...overrides,
    })
    await new Promise<void>((resolve) => app.http.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(app.http.address() as AddressInfo).port}`
  }, 30_000)

  afterEach(() => {
    for (const tab of [...Tab.all]) tab.close()
  })

  afterAll(async () => {
    await app?.close()
    await drop()
  })

  return {
    get app() {
      return app
    },
    skip: (ms) => (ahead += ms),
    resets,
    person: () => new Person(url),
    async host(name = `Host${++hosts}`) {
      const person = new Person(url)
      const { status, error } = await person.register(name)
      if (status !== 200) throw new Error(`Could not register ${name}: ${status} ${error?.message}`)
      return person
    },
    async guest(code, name) {
      const person = new Person(url)
      await person.becomeGuest()
      const { status, error } = await person.join(code, name)
      if (status !== 204) throw new Error(`${name} could not join: ${status} ${error?.message}`)
      return person
    },
  }
}
