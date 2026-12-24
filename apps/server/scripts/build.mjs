import { build } from 'esbuild'

// Our own packages are bundled in. Installed ones stay in node_modules.
await build({
  entryPoints: ['src/main.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  sourcemap: true,
  packages: 'external',
  alias: { '@musicspace/contracts': '../../packages/contracts/src/index.ts' },
})
