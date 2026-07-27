import {
  ensurePreviewButtonIconStyle,
  ensurePreviewCspMeta,
  sanitizePreviewHtml
} from '@shared/preview/previewAssets'
import {
  injectPreviewRuntime,
  PREVIEW_PAGE_SYNC_SCRIPT
} from '@shared/preview/previewRuntime'

function ensureHead(html: string): string {
  if (/<head[\s>]/i.test(html)) return html
  if (/<html[^>]*>/i.test(html)) {
    return html.replace(/<html[^>]*>/i, (match) => `${match}<head></head>`)
  }
  return `<head></head>${html}`
}

function injectAfterHead(html: string, snippet: string): string {
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${snippet}`)
  }
  return `${snippet}${html}`
}

function injectPreviewPageSync(html: string): string {
  if (html.includes('data-protope-page-sync')) return html
  return injectAfterHead(html, PREVIEW_PAGE_SYNC_SCRIPT)
}

/** Prepare a raw on-disk HTML page for the local preview HTTP server. */
export function prepareRawHtmlForHttpPreview(html: string): string {
  const { html: sanitized } = sanitizePreviewHtml(html)
  let output = ensurePreviewCspMeta(sanitized)
  output = ensureHead(output)
  output = ensurePreviewButtonIconStyle(output)
  output = injectPreviewPageSync(output)

  if (!output.includes('data-protope-preview-runtime')) {
    output = injectPreviewRuntime(output, 'create')
  }

  return output
}

/** Ensure renderer-built preview HTML reports its URL to the parent frame. */
export function ensurePreviewPageSync(html: string): string {
  return injectPreviewPageSync(html)
}
