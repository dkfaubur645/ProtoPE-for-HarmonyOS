import { PREVIEW_STORAGE_SHIM_SCRIPT, type PreviewStorageState } from '@shared/preview/previewStorage'
import {
  ensurePreviewButtonIconStyle,
  ensurePreviewCspMeta,
  sanitizePreviewHtml
} from '@shared/preview/previewAssets'
import { PREVIEW_NAVIGATION_GUARD_SCRIPT } from '@shared/preview/previewRuntime'

const EMPTY_DOC = '<!DOCTYPE html><html><head></head><body></body></html>'

export { stripBlockedPreviewPatterns } from '@shared/preview/previewAssets'

function ensureHeadElement(html: string): string {
  if (/<head[\s>]/i.test(html)) return html
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head></head>`)
  }
  return `<head></head>${html}`
}

function injectPreviewHeadScripts(
  html: string,
  storage: PreviewStorageState,
  autoNavigate?: string,
  routeSuffix = ''
): string {
  const payload = JSON.stringify(storage).replace(/</g, '\\u003c')
  const bootstrap = `<script data-protope-storage-bootstrap>window.__protopeStorageBootstrap=${payload};</script>`
  const route = routeSuffix
    ? `<script data-protope-route-bootstrap>(function(){try{history.replaceState(null,'',${JSON.stringify(routeSuffix)});}catch(e){}})();</script>`
    : ''
  const autoNav = autoNavigate
    ? `<script>window.__protopeAutoNavigate=${JSON.stringify(autoNavigate)};</script>`
    : ''
  const block = `${PREVIEW_NAVIGATION_GUARD_SCRIPT}${route}${bootstrap}${PREVIEW_STORAGE_SHIM_SCRIPT}${autoNav}`

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${block}`)
  }
  return `${block}${html}`
}

/** Final preview document pipeline (loaded via iframe srcDoc). */
export function preparePreviewSrcDoc(html: string, storage: PreviewStorageState, routeSuffix = ''): string {
  if (!html.trim()) return EMPTY_DOC

  const { html: sanitized, autoNavigate } = sanitizePreviewHtml(html)
  let output = ensurePreviewCspMeta(sanitized)
  output = ensureHeadElement(output)
  output = ensurePreviewButtonIconStyle(output)
  output = injectPreviewHeadScripts(output, storage, autoNavigate, routeSuffix)
  return output
}
