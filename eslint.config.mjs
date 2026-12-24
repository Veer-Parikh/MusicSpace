import nextVitals from 'eslint-config-next/core-web-vitals'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const webFiles = ['apps/web/**/*.{ts,tsx}', 'packages/jukebox/**/*.{ts,tsx}']

export default defineConfig([
  globalIgnores([
    '**/node_modules/**',
    '**/.next/**',
    '**/dist/**',
    '**/next-env.d.ts',
    'apps/server/src/generated/**',
    '.superpowers/**',
    'frontend/**',
    'backend/**',
    'test-results/**',
    'playwright-report/**',
  ]),
  ...tseslint.configs.strict,
  ...nextVitals.map((config) => ({ ...config, files: webFiles })),
  {
    settings: { next: { rootDir: 'apps/web' }, react: { version: '19' } },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    // The phone remote must never pull in the 3D scene.
    files: ['apps/web/src/features/{remote,queue,join,account,session}/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@musicspace/jukebox', 'three', 'three/*', '@react-three/*'], message: 'The remote must stay free of 3D code.' }] },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}', 'e2e/**', 'scripts/**'],
    rules: { '@typescript-eslint/no-non-null-assertion': 'off', 'no-console': 'off' },
  },
])
