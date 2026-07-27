import { buildSync } from 'esbuild'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const entry = join(__dirname, 'file-tree-display-smoke-entry.ts')
const out = join(__dirname, 'file-tree-display-smoke-bundled.mjs')

buildSync({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  alias: {
    '@shared': join(__dirname, '../src/shared'),
    '@renderer': join(__dirname, '../src/renderer')
  }
})

await import(`${out}?t=${Date.now()}`)
