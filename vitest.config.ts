import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const webSource = fileURLToPath(new URL('./apps/web/src', import.meta.url))

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'contracts', root: './packages/contracts', include: ['src/**/*.test.ts'], isolate: false } },
      { test: { name: 'jukebox', root: './packages/jukebox', include: ['src/logic/**/*.test.ts'], isolate: false } },
      {
        plugins: [react()],
        test: { name: 'scene', root: './packages/jukebox', include: ['src/scene/**/*.test.tsx'], environment: 'jsdom', isolate: false },
      },
      {
        plugins: [react()],
        resolve: { alias: { '@': webSource } },
        test: {
          name: 'web',
          root: './apps/web',
          include: ['src/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          isolate: false,
        },
      },
      {
        test: {
          name: 'server',
          root: './apps/server',
          include: ['src/**/*.test.ts'],
          globalSetup: ['./src/test/global-setup.ts'],
          testTimeout: 15_000,
          isolate: false,
        },
      },
    ],
  },
})
