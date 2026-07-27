import { buildSync } from 'esbuild'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const entry = join(__dirname, 'ai-plan-confirmation-smoke-entry.ts')
const out = join(__dirname, 'ai-plan-confirmation-smoke-bundled.mjs')

buildSync({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  alias: { '@shared': join(__dirname, '../src/shared') }
})

await import(`${out}?t=${Date.now()}`)
