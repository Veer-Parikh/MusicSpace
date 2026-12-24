import { defineConfig } from '@playwright/test'

const WEB = 'http://localhost:3100'
const SERVER = 'http://localhost:4100'

/** Use the graphics card where there is one. CI machines draw 3D in software. */
const GRAPHICS = process.env.CI
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
  : ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : [])]

/** Runs the real server and a production build of the web app, with made-up songs and a player that only keeps time. */
export default defineConfig({
  testDir: './e2e',
  timeout: process.env.CI ? 120_000 : 45_000,
  expect: { timeout: process.env.CI ? 20_000 : 10_000 },
  fullyParallel: true,
  // Each party can open three isolated contexts, in addition to a WebGL stage.
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // Times are only fair when nothing else is running, so they are measured last.
  projects: [
    { name: 'behaviour', testIgnore: 'speed.spec.ts' },
    { name: 'speed', testMatch: 'speed.spec.ts', dependencies: ['behaviour'] },
  ],
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: WEB,
    channel: 'chromium',
    launchOptions: { args: GRAPHICS },
    screenshot: 'only-on-failure',
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  webServer: [
    { command: 'node e2e/start-server.mjs', url: `${SERVER}/health`, reuseExistingServer: !process.env.CI, timeout: 60_000, stdout: 'pipe' },
    {
      command: `npm run ${process.env.E2E_SKIP_BUILD ? 'start' : 'build-and-start'} -w apps/web -- -p 3100`,
      url: `${WEB}/terms`,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: { NEXT_PUBLIC_SERVER_URL: SERVER, NEXT_PUBLIC_PLAYER: 'fake' },
    },
  ],
})
