import type { GeneratedFile } from '@shared/types/ai'

export interface CanonicalProjectFiles {
  html?: string
  css?: string
  js?: string
  /** All html/css/js paths currently in the project */
  paths: string[]
}

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\/+/, '')
}

function depth(filePath: string): number {
  return normalizePath(filePath).split('/').filter(Boolean).length
}

function pickShallowest(paths: string[], preferredNames: string[] = []): string | undefined {
  if (paths.length === 0) return undefined

  for (const name of preferredNames) {
    const hit = paths.find((path) => path.split('/').pop()?.toLowerCase() === name.toLowerCase())
    if (hit) return normalizePath(hit)
  }

  return [...paths].sort((a, b) => depth(a) - depth(b) || a.localeCompare(b))[0]
}

/** Resolve the primary html / css / js entry points for an existing project. */
export function resolveCanonicalProjectFiles(
  projectFiles: Array<{ path: string; content: string }>
): CanonicalProjectFiles | null {
  const paths = projectFiles
    .map((file) => normalizePath(file.path))
    .filter((path) => /\.(html|css|js)$/i.test(path))

  if (paths.length === 0) return null

  return {
    html: pickShallowest(
      paths.filter((path) => /\.html$/i.test(path)),
      ['index.html']
    ),
    css: pickShallowest(
      paths.filter((path) => /\.css$/i.test(path)),
      ['styles.css', 'style.css']
    ),
    js: pickShallowest(
      paths.filter((path) => /\.js$/i.test(path)),
      ['script.js']
    ),
    paths
  }
}

function pickBestGeneratedFile(files: GeneratedFile[], canonicalPath?: string): GeneratedFile | undefined {
  if (files.length === 0) return undefined
  if (files.length === 1) return files[0]

  const atCanonical = canonicalPath
    ? files.find((file) => normalizePath(file.path) === normalizePath(canonicalPath))
    : undefined
  if (atCanonical) return atCanonical

  return [...files].sort((a, b) => b.content.length - a.content.length)[0]
}

/**
 * Normalize AI output for an existing project:
 * - Keep ALL generated HTML pages
 * - Merge CSS/JS onto canonical shared files when present
 */
export function normalizeGeneratedToCanonical(
  generated: GeneratedFile[],
  canonical: CanonicalProjectFiles | null
): GeneratedFile[] {
  if (!canonical || generated.length === 0) return generated

  const htmlFiles = generated.filter((file) => /\.html$/i.test(file.path))
  const cssFiles = generated.filter((file) => /\.css$/i.test(file.path))
  const jsFiles = generated.filter((file) => /\.js$/i.test(file.path))

  const normalized: GeneratedFile[] = []
  const seen = new Set<string>()

  for (const file of htmlFiles) {
    const path = normalizePath(file.path)
    if (seen.has(path)) continue
    seen.add(path)
    normalized.push({ path, content: file.content })
  }

  const css = pickBestGeneratedFile(cssFiles, canonical.css)
  if (css && canonical.css) {
    normalized.push({ path: canonical.css, content: css.content })
  } else {
    for (const file of cssFiles) {
      const path = normalizePath(file.path)
      if (seen.has(path)) continue
      seen.add(path)
      normalized.push({ path, content: file.content })
    }
  }

  const js = pickBestGeneratedFile(jsFiles, canonical.js)
  if (js && canonical.js) {
    normalized.push({ path: canonical.js, content: js.content })
  } else {
    for (const file of jsFiles) {
      const path = normalizePath(file.path)
      if (seen.has(path)) continue
      seen.add(path)
      normalized.push({ path, content: file.content })
    }
  }

  return normalized.length > 0 ? normalized : generated
}

export function buildCanonicalFilesInstruction(canonical: CanonicalProjectFiles): string {
  const htmlPages = canonical.paths.filter((path) => /\.html$/i.test(path))

  const lines = [
    '## Project Layout (Multi-page)',
    `- Entry HTML (preview home): ${canonical.html ?? 'index.html'}`,
    htmlPages.length > 0
      ? `- HTML pages in project: ${htmlPages.join(', ')}`
      : '- No HTML pages yet',
    canonical.css ? `- Shared CSS: ${canonical.css}` : '- Shared CSS: styles.css',
    canonical.js ? `- Shared JS: ${canonical.js}` : '- Shared JS: script.js',
    '',
    'When generating code:',
    '- Keep index.html as the main entry',
    '- Add or update separate .html files for additional screens',
    '- Link the same styles.css and script.js from every HTML page',
    '- Navigate between pages with relative links (href="other.html")',
    '- Output FULL merged content for each file you change in XML <files>'
  ]

  return lines.join('\n')
}
