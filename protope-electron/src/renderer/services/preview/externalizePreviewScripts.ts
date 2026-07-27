function toScriptDataUrl(code: string): string {
  const bytes = new TextEncoder().encode(code)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return `data:text/javascript;base64,${btoa(binary)}`
}

/**
 * Convert inline <script> bodies to data: src URLs so preview iframes run under the
 * parent CSP (script-src 'self' data:) without 'unsafe-inline'.
 */
export function externalizePreviewScripts(html: string): { html: string } {
  const doc = new DOMParser().parseFromString(html, 'text/html')

  for (const script of Array.from(doc.querySelectorAll('script'))) {
    const code = script.textContent ?? ''
    if (!code.trim()) continue
    if (script.getAttribute('src')) continue

    const isModule = script.getAttribute('type') === 'module'
    script.textContent = ''
    script.setAttribute('src', toScriptDataUrl(code))
    script.removeAttribute('async')
    script.removeAttribute('defer')

    if (isModule) {
      script.setAttribute('type', 'module')
    } else {
      script.removeAttribute('type')
    }
  }

  const hasDoctype = /^\s*<!doctype/i.test(html)
  const serialized = doc.documentElement.outerHTML
  const output = hasDoctype ? `<!DOCTYPE html>\n${serialized}` : serialized

  return { html: output }
}
