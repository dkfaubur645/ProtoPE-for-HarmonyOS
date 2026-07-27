import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkgPath = resolve(rootDir, 'package.json')
const constantsPath = resolve(rootDir, 'src/shared/constants.ts')

const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'))
const version = pkg.version?.trim()

const semverPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
if (!version || !semverPattern.test(version)) {
  console.error(`Invalid package.json version: ${version ?? '(missing)'}`)
  process.exit(1)
}

const constantsSource = readFileSync(constantsPath, 'utf8')
if (!constantsSource.includes('__APP_VERSION__')) {
  console.error('src/shared/constants.ts must read APP_VERSION from __APP_VERSION__')
  process.exit(1)
}

const hardcodedVersion = constantsSource.match(
  /export const APP_VERSION(?:\s*:\s*string)?\s*=\s*['"`]\d+\.\d+\.\d+/
)
if (hardcodedVersion) {
  console.error('src/shared/constants.ts must not hardcode APP_VERSION; use __APP_VERSION__ instead')
  process.exit(1)
}

console.log(`Version sync OK: ${version} (source: package.json)`)
