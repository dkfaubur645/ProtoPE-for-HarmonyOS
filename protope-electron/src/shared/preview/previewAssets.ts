import {
  isExternalUrl,
  resolveCssImportPath
} from '@shared/preview/resolveHtmlAssetPath'

export interface ExternalUrlFetchResult {
  content?: string
  base64?: string
  contentType?: string
}

export interface BinaryAsset {
  base64: string
  contentType: string
}

export type ReadBinaryFn = (path: string) => Promise<BinaryAsset | null>
export type FetchExternalBinaryFn = (url: string) => Promise<BinaryAsset | null>

const PREVIEW_CSP =
  "default-src * data: blob: 'unsafe-inline' 'unsafe-eval'; " +
  "script-src * data: blob: 'unsafe-inline' 'unsafe-eval'; " +
  "style-src * data: blob: 'unsafe-inline'; " +
  "img-src * data: blob:; font-src * data: blob:; connect-src * data: blob:; " +
  "worker-src * data: blob:; child-src * data: blob:;"

const PREVIEW_BUTTON_ICON_STYLE = `
button svg,
button img,
button i,
button [class*="icon"],
a[role="button"] svg,
a[role="button"] img,
a[role="button"] i,
a[role="button"] [class*="icon"],
.btn svg,
.btn img,
.btn i,
.btn [class*="icon"] {
  max-width: 1.25em !important;
  max-height: 1.25em !important;
  width: min(1.25em, 20px) !important;
  height: min(1.25em, 20px) !important;
  flex: 0 0 auto !important;
}
button .icon-hero,
a[role="button"] .icon-hero,
.btn .icon-hero {
  max-width: 1.5em !important;
  max-height: 1.5em !important;
  width: min(1.5em, 24px) !important;
  height: min(1.5em, 24px) !important;
}
`

/** CSP enforced on the preview iframe document (via iframe[csp] + meta tag). */
export const PREVIEW_IFRAME_CSP = PREVIEW_CSP

export function toAbsoluteUrl(url: string): string {
  const trimmed = url.trim()
  if (trimmed.startsWith('//')) return `https:${trimmed}`
  return trimmed
}

export async function fetchExternalText(url: string): Promise<string | null> {
  const absolute = toAbsoluteUrl(url)
  if (!/^https?:\/\//i.test(absolute)) return null

  try {
    const response = await fetch(absolute)
    if (!response.ok) return null
    return await response.text()
  } catch {
    return null
  }
}

/** Ensure preview HTML carries the meta CSP (iframe[csp] is not used — it breaks srcDoc). */
export function ensurePreviewButtonIconStyle(html: string): string {
  if (html.includes('data-protope-button-icon-style')) return html

  const styleTag = `<style data-protope-button-icon-style>${PREVIEW_BUTTON_ICON_STYLE}</style>`
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${styleTag}`)
  }
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head>${styleTag}</head>`)
  }
  return `${styleTag}${html}`
}

export function ensurePreviewCspMeta(html: string): string {
  const escaped = PREVIEW_CSP.replace(/"/g, '&quot;')
  const metaTag = `<meta http-equiv="Content-Security-Policy" content="${escaped}">`

  if (/http-equiv=["']Content-Security-Policy["']/i.test(html)) {
    return html.replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/i, metaTag)
  }

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${metaTag}`)
  }

  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head>${metaTag}</head>`)
  }

  return `${metaTag}${html}`
}

/** Strip foreign CSP / meta refresh; return optional in-preview redirect target. */
export function sanitizePreviewHtml(html: string): { html: string; autoNavigate?: string } {
  let autoNavigate: string | undefined

  const output = html
    .replace(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '')
    .replace(/<meta[^>]+http-equiv=["']refresh["'][^>]*>/gi, (tag) => {
      const contentMatch = tag.match(/content\s*=\s*["']([^"']+)["']/i)
      if (!contentMatch) return ''
      const urlMatch = contentMatch[1].match(/url\s*=\s*([^;'"\s]+)/i)
      if (urlMatch) {
        autoNavigate = urlMatch[1].replace(/^['"]|['"]$/g, '')
      }
      return ''
    })

  return { html: output, autoNavigate }
}

/** @deprecated Use sanitizePreviewHtml */
export function stripBlockedPreviewPatterns(html: string): string {
  return sanitizePreviewHtml(html).html
}

/** Allow CDN chart libraries and inline scripts inside preview iframe documents. */
export function preparePreviewDocument(doc: Document): void {
  doc
    .querySelectorAll('meta[http-equiv="Content-Security-Policy" i]')
    .forEach((node) => node.remove())

  const meta = doc.createElement('meta')
  meta.setAttribute('http-equiv', 'Content-Security-Policy')
  meta.setAttribute('content', PREVIEW_CSP)
  doc.head?.prepend(meta)
}

export function isExternalAssetUrl(url: string): boolean {
  return isExternalUrl(url)
}

const CSS_URL_RE = /url\(\s*(?:(['"])([^'"]*)\1|([^'")]+))\s*\)/gi

const MIME_BY_EXT: Record<string, string> = {
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
  eot: 'application/vnd.ms-fontobject',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp'
}

export function mimeFromAssetPath(pathOrUrl: string): string {
  const ext = pathOrUrl.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? ''
  return MIME_BY_EXT[ext] ?? 'application/octet-stream'
}

export function resolveCssAssetReference(
  cssBase: string,
  projectRoot: string,
  rawUrl: string
): { kind: 'external'; url: string } | { kind: 'local'; path: string } | null {
  const url = rawUrl.trim()
  if (!url || url.startsWith('#') || /^data:/i.test(url)) return null

  if (isExternalAssetUrl(url)) {
    return { kind: 'external', url: toAbsoluteUrl(url) }
  }

  if (/^https?:\/\//i.test(cssBase)) {
    try {
      return { kind: 'external', url: new URL(url, cssBase).href }
    } catch {
      return null
    }
  }

  const path = resolveCssImportPath(cssBase, projectRoot, url)
  return path ? { kind: 'local', path } : null
}

/** Replace relative `url(...)` references in CSS with inlined data URLs. */
export async function inlineCssAssetUrls(
  css: string,
  cssBase: string,
  projectRoot: string,
  readBinary: ReadBinaryFn,
  fetchExternalBinary: FetchExternalBinaryFn
): Promise<string> {
  const replacements: Array<{ match: string; dataUrl: string }> = []
  let m: RegExpExecArray | null

  CSS_URL_RE.lastIndex = 0
  while ((m = CSS_URL_RE.exec(css)) !== null) {
    const rawUrl = (m[2] ?? m[3] ?? '').trim()
    const ref = resolveCssAssetReference(cssBase, projectRoot, rawUrl)
    if (!ref) continue

    let asset: BinaryAsset | null = null
    if (ref.kind === 'external') {
      asset = await fetchExternalBinary(ref.url)
    } else {
      asset = await readBinary(ref.path)
    }
    if (!asset) continue

    const mime =
      asset.contentType || mimeFromAssetPath(ref.kind === 'external' ? ref.url : ref.path)
    replacements.push({
      match: m[0],
      dataUrl: `url("data:${mime};base64,${asset.base64}")`
    })
  }

  let result = css
  for (const { match, dataUrl } of replacements) {
    result = result.replace(match, dataUrl)
  }
  return result
}
