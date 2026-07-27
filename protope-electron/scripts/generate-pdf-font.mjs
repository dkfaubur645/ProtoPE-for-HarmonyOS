import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import fonteditor from 'fonteditor-core'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const woff2Path = path.resolve(
  __dirname,
  '../node_modules/@fontsource/noto-sans-sc/files/noto-sans-sc-chinese-simplified-400-normal.woff2'
)
const outPath = path.resolve(__dirname, '../src/renderer/assets/fonts/NotoSansSC-Regular.ttf')

await fonteditor.woff2.init()

const woff2Buffer = fs.readFileSync(woff2Path)
const arrayBuffer = woff2Buffer.buffer.slice(
  woff2Buffer.byteOffset,
  woff2Buffer.byteOffset + woff2Buffer.byteLength
)
const ttfBuffer = fonteditor.woff2tottf(arrayBuffer)
fs.mkdirSync(path.dirname(outPath), { recursive: true })
fs.writeFileSync(outPath, Buffer.from(ttfBuffer))
console.log(`Generated ${outPath} (${ttfBuffer.byteLength} bytes)`)
