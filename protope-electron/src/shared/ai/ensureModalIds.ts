/**
 * Ensure every modal/dialog/drawer/popover container in a generated HTML file
 * has a stable, semantic native `id`. AI prompts already instruct the model
 * to add ids, but this is a defensive post-process so that the
 * `modalContainerSelector` recorded on a requirement stays valid across
 * regenerations (since `previewRuntime.buildSelector` prefers `#id`).
 *
 * Heuristics for choosing an id when one is missing:
 *  1. existing `aria-labelledby="x"` → use `<kind>-<x>`
 *  2. inner heading text (h1/h2/h3) → slugify
 *  3. semantic class names that look like `login-modal` → reuse stem
 *  4. fallback: `<kind>-1`, `<kind>-2`, ... by appearance order
 *
 * `<kind>` is inferred from class names / role: `dialog` | `drawer` | `popover`
 * | `sheet` | `lightbox`, defaulting to `modal`.
 */

// Match any element open tag whose attributes suggest it's a modal container.
const MODAL_OPEN_TAG_REGEX =
  /<(?<tag>div|aside|section|dialog|form)\b(?<attrs>[^>]*?(?:role=["'](?:dialog|alertdialog)["']|aria-modal=["']true["']|data-modal\b|class=["'][^"']*\b(?:modal|dialog|drawer|popover|sheet|lightbox|overlay)\b[^"']*["'])[^>]*)>/gi

const ID_ATTR_REGEX = /\bid=["']([A-Za-z_][\w-]*)["']/i
const CLASS_ATTR_REGEX = /\bclass=["']([^"']+)["']/i
const ARIA_LABELLEDBY_REGEX = /\baria-labelledby=["']([A-Za-z_][\w-]*)["']/i
const ROLE_ATTR_REGEX = /\brole=["'](dialog|alertdialog)["']/i

const KIND_CLASS_TOKENS = ['dialog', 'drawer', 'popover', 'sheet', 'lightbox'] as const

function inferKind(attrs: string): string {
  const role = ROLE_ATTR_REGEX.exec(attrs)?.[1]
  if (role === 'alertdialog') return 'dialog'
  const classes = (CLASS_ATTR_REGEX.exec(attrs)?.[1] ?? '').toLowerCase().split(/\s+/)
  for (const token of KIND_CLASS_TOKENS) {
    if (classes.some((c) => c === token || c.endsWith(`-${token}`) || c.startsWith(`${token}-`))) {
      return token
    }
  }
  return 'modal'
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u4e00-\u9fff]/g, '') // strip CJK chars (slugify can't handle them meaningfully)
    .replace(/[^\w]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
}

function pickSemanticStem(attrs: string, segmentAfterTag: string): string | null {
  const labelledBy = ARIA_LABELLEDBY_REGEX.exec(attrs)?.[1]
  if (labelledBy) {
    const slug = slugify(labelledBy)
    if (slug) return slug
  }

  const headingMatch = /<h[1-3][^>]*>([\s\S]{0,160}?)<\/h[1-3]>/i.exec(segmentAfterTag)
  if (headingMatch) {
    const text = headingMatch[1].replace(/<[^>]+>/g, ' ').trim()
    const slug = slugify(text)
    if (slug) return slug
  }

  const classes = CLASS_ATTR_REGEX.exec(attrs)?.[1]?.toLowerCase().split(/\s+/) ?? []
  for (const cls of classes) {
    if (KIND_CLASS_TOKENS.includes(cls as (typeof KIND_CLASS_TOKENS)[number]) || cls === 'modal') {
      continue
    }
    const stem = cls.replace(/-?(modal|dialog|drawer|popover|sheet|lightbox|overlay)$/i, '')
    if (stem && stem.length >= 3) {
      const slug = slugify(stem)
      if (slug) return slug
    }
  }

  return null
}

function collectExistingIds(html: string, ignoreRanges: Array<[number, number]>): Set<string> {
  const ids = new Set<string>()
  const re = /\bid=["']([A-Za-z_][\w-]*)["']/gi
  for (const m of html.matchAll(re)) {
    if (isInsideIgnoreRange(m.index ?? 0, ignoreRanges)) continue
    ids.add(m[1])
  }
  return ids
}

/**
 * Build a sorted list of [start, end) ranges that must NOT be modified
 * (script bodies, style bodies, HTML comments). These contain arbitrary
 * text — including string literals that look like `<div class="modal">`
 * — and any rewriting inside them will corrupt the generated file.
 */
function collectIgnoreRanges(html: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  const patterns: RegExp[] = [
    /<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,
    /<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,
    /<!--[\s\S]*?-->/g
  ]
  for (const re of patterns) {
    for (const m of html.matchAll(re)) {
      const start = m.index ?? 0
      ranges.push([start, start + m[0].length])
    }
  }
  ranges.sort((a, b) => a[0] - b[0])
  return ranges
}

function isInsideIgnoreRange(index: number, ranges: Array<[number, number]>): boolean {
  // Linear scan is fine — ranges are tiny in practice.
  for (const [start, end] of ranges) {
    if (index >= end) continue
    if (index < start) return false
    return true
  }
  return false
}

function uniquify(base: string, taken: Set<string>): string {
  if (!taken.has(base)) {
    taken.add(base)
    return base
  }
  let i = 2
  while (taken.has(`${base}-${i}`)) i++
  const out = `${base}-${i}`
  taken.add(out)
  return out
}

/**
 * Return a possibly-modified copy of `html` where every modal-like container
 * has a stable semantic `id`. Idempotent.
 */
export function ensureModalIds(html: string): string {
  if (!html || typeof html !== 'string') return html
  if (!/<\w+/.test(html)) return html

  const ignoreRanges = collectIgnoreRanges(html)
  const existingIds = collectExistingIds(html, ignoreRanges)
  const kindCounters = new Map<string, number>()

  let output = ''
  let cursor = 0
  const regex = new RegExp(MODAL_OPEN_TAG_REGEX.source, 'gi')
  let match: RegExpExecArray | null

  while ((match = regex.exec(html)) != null) {
    const fullTag = match[0]
    const tagStart = match.index
    const tagEnd = tagStart + fullTag.length

    // Skip matches inside <script>/<style>/comments — they're string literals,
    // not real DOM. Rewriting them would corrupt JS code or templates.
    if (isInsideIgnoreRange(tagStart, ignoreRanges)) continue

    output += html.slice(cursor, tagStart)

    const attrs = match.groups?.['attrs'] ?? ''
    if (ID_ATTR_REGEX.test(attrs)) {
      output += fullTag
      cursor = tagEnd
      continue
    }

    const kind = inferKind(attrs)
    const segmentAfterTag = html.slice(tagEnd, tagEnd + 600)
    const semantic = pickSemanticStem(attrs, segmentAfterTag)

    let candidate: string
    if (semantic) {
      candidate = `${kind}-${semantic}`
    } else {
      const next = (kindCounters.get(kind) ?? 0) + 1
      kindCounters.set(kind, next)
      candidate = `${kind}-${next}`
    }
    const finalId = uniquify(candidate, existingIds)

    const tagName = match.groups?.['tag'] ?? 'div'
    // Insert id immediately after the tag name to keep formatting predictable.
    const newTag = fullTag.replace(
      new RegExp(`^<${tagName}\\b`, 'i'),
      `<${tagName} id="${finalId}"`
    )
    output += newTag
    cursor = tagEnd
  }

  output += html.slice(cursor)
  return output
}
