import {
  resolveCssImportPath,
  resolveHtmlAssetPath
} from '@shared/preview/resolveHtmlAssetPath'
import { injectPreviewRuntime, type PreviewInteractionMode } from '@shared/preview/previewRuntime'
import {
  fetchExternalText,
  inlineCssAssetUrls,
  isExternalAssetUrl,
  preparePreviewDocument,
  toAbsoluteUrl,
  type FetchExternalBinaryFn,
  type ReadBinaryFn
} from '@shared/preview/previewAssets'
import {
  ensurePreviewButtonIconStyle,
  sanitizePreviewHtml
} from '@shared/preview/previewAssets'

export type ReadFileFn = (path: string) => Promise<string | null>
export type FetchExternalFn = (url: string) => Promise<string | null>

const CSS_IMPORT_RE =
  /@import\s+(?:url\(\s*['"]?([^'")\s]+)['"]?\s*\)|['"]([^'"]+)['"])\s*[^;]*;/gi

function isExternalCssBase(cssBase: string): boolean {
  return /^https?:\/\//i.test(cssBase)
}

async function inlineCssImports(
  css: string,
  cssBase: string,
  projectRoot: string,
  readFile: ReadFileFn,
  fetchExternal: FetchExternalFn,
  depth: number
): Promise<string> {
  if (depth <= 0) return css

  const replacements: Array<{ match: string; content: string }> = []
  let m: RegExpExecArray | null

  CSS_IMPORT_RE.lastIndex = 0
  while ((m = CSS_IMPORT_RE.exec(css)) !== null) {
    const importUrl = (m[1] ?? m[2] ?? '').trim()
    if (!importUrl) continue

    let imported: string | null = null
    let importedBase = cssBase
    if (isExternalAssetUrl(importUrl)) {
      importedBase = toAbsoluteUrl(importUrl)
      imported = await fetchExternal(importedBase)
    } else if (isExternalCssBase(cssBase)) {
      try {
        importedBase = new URL(importUrl, cssBase).href
        imported = await fetchExternal(importedBase)
      } catch {
        continue
      }
    } else {
      const resolved = resolveCssImportPath(cssBase, projectRoot, importUrl)
      if (resolved) {
        importedBase = resolved
        imported = await readFile(resolved)
      }
    }
    if (imported === null) continue

    const inlined = await inlineCssImports(
      imported,
      importedBase,
      projectRoot,
      readFile,
      fetchExternal,
      depth - 1
    )
    replacements.push({ match: m[0], content: inlined })
  }

  let result = css
  for (const { match, content } of replacements) {
    result = result.replace(match, content)
  }
  return result
}

async function processCssText(
  css: string,
  cssBase: string,
  projectRoot: string,
  readFile: ReadFileFn,
  fetchExternal: FetchExternalFn,
  readBinary: ReadBinaryFn,
  fetchExternalBinary: FetchExternalBinaryFn,
  maxCssImportDepth: number
): Promise<string> {
  css = await inlineCssImports(
    css,
    cssBase,
    projectRoot,
    readFile,
    fetchExternal,
    maxCssImportDepth
  )
  return inlineCssAssetUrls(css, cssBase, projectRoot, readBinary, fetchExternalBinary)
}

function copyElementAttributes(from: Element, to: Element, skip: Set<string>) {
  for (const attr of from.attributes) {
    if (!skip.has(attr.name)) {
      to.setAttribute(attr.name, attr.value)
    }
  }
}

export async function buildHtmlPreviewDocument(options: {
  htmlPath: string
  htmlContent: string
  projectRoot: string
  readFile: ReadFileFn
  readBinary?: ReadBinaryFn
  fetchExternal?: FetchExternalFn
  fetchExternalBinary?: FetchExternalBinaryFn
  maxCssImportDepth?: number
  interactionMode?: PreviewInteractionMode
}): Promise<string> {
  const { htmlPath, htmlContent, projectRoot, readFile, maxCssImportDepth = 3 } = options
  const interactionMode = options.interactionMode ?? 'create'
  const fetchExternal: FetchExternalFn =
    options.fetchExternal ??
    (async (url) => fetchExternalText(url))
  const fetchExternalBinary: FetchExternalBinaryFn =
    options.fetchExternalBinary ??
    (async () => null)
  const readBinary: ReadBinaryFn = options.readBinary ?? (async () => null)
  const doc = new DOMParser().parseFromString(sanitizePreviewHtml(htmlContent).html, 'text/html')
  preparePreviewDocument(doc)

  const stylesheetLinks = Array.from(
    doc.querySelectorAll('link[rel="stylesheet"][href], link[href][rel~="stylesheet"]')
  )

  for (const link of stylesheetLinks) {
    const href = link.getAttribute('href')
    if (!href) continue

    if (isExternalAssetUrl(href)) {
      const cssBase = toAbsoluteUrl(href)
      const css = await fetchExternal(cssBase)
      if (css !== null) {
        const inlined = await processCssText(
          css,
          cssBase,
          projectRoot,
          readFile,
          fetchExternal,
          readBinary,
          fetchExternalBinary,
          maxCssImportDepth
        )
        const style = doc.createElement('style')
        if (link.getAttribute('media')) {
          style.setAttribute('media', link.getAttribute('media')!)
        }
        style.textContent = inlined
        link.replaceWith(style)
      }
      continue
    }

    const resolved = resolveHtmlAssetPath(htmlPath, projectRoot, href)
    if (!resolved) continue

    let css = await readFile(resolved)
    if (css === null) continue

    css = await processCssText(
      css,
      resolved,
      projectRoot,
      readFile,
      fetchExternal,
      readBinary,
      fetchExternalBinary,
      maxCssImportDepth
    )

    const style = doc.createElement('style')
    if (link.getAttribute('media')) {
      style.setAttribute('media', link.getAttribute('media')!)
    }
    style.textContent = css
    link.replaceWith(style)
  }

  const inlineStyleTags = Array.from(doc.querySelectorAll('style'))
  for (const styleEl of inlineStyleTags) {
    let css = styleEl.textContent ?? ''
    css = await processCssText(
      css,
      htmlPath,
      projectRoot,
      readFile,
      fetchExternal,
      readBinary,
      fetchExternalBinary,
      maxCssImportDepth
    )
    styleEl.textContent = css
  }

  const scriptTags = Array.from(doc.querySelectorAll('script[src]'))
  for (const script of scriptTags) {
    const src = script.getAttribute('src')
    if (!src) continue

    if (isExternalAssetUrl(src)) {
      const js = await fetchExternal(toAbsoluteUrl(src))
      if (js !== null) {
        const inline = doc.createElement('script')
        copyElementAttributes(script, inline, new Set(['src', 'async', 'defer']))
        inline.textContent = js
        script.replaceWith(inline)
      }
      continue
    }

    const resolved = resolveHtmlAssetPath(htmlPath, projectRoot, src)
    if (!resolved) continue

    const js = await readFile(resolved)
    if (js === null) continue

    const inline = doc.createElement('script')
    copyElementAttributes(script, inline, new Set(['src']))
    inline.textContent = js
    script.replaceWith(inline)
  }

  const hasDoctype = /^\s*<!doctype/i.test(htmlContent)
  const serialized = doc.documentElement.outerHTML
  const base = hasDoctype ? `<!DOCTYPE html>\n${serialized}` : serialized
  return injectPreviewRuntime(ensurePreviewButtonIconStyle(base), interactionMode)
}
