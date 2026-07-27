import mermaid from 'mermaid'

// Eager-load Mermaid diagram chunks to avoid runtime dynamic import failures (dev @fs URLs, etc.).
import.meta.glob('../../../../node_modules/mermaid/dist/chunks/mermaid.core/*.mjs', { eager: true })

let initializedTheme: 'light' | 'dark' | null = null
let loadersReady: Promise<void> | null = null

export function ensureMermaidTheme(resolved: 'light' | 'dark'): void {
  if (initializedTheme === resolved) return

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    htmlLabels: false,
    theme: resolved === 'dark' ? 'dark' : 'default',
    fontFamily: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif'
  })

  initializedTheme = resolved
}

export function ensureMermaidReady(resolved: 'light' | 'dark'): Promise<void> {
  ensureMermaidTheme(resolved)
  if (!loadersReady) {
    loadersReady = mermaid
      .parse('flowchart TD\n  protopeWarmup-->done', { suppressErrors: true })
      .then(() => undefined)
      .catch(() => undefined)
  }
  return loadersReady
}

export function preloadMermaid(resolved: 'light' | 'dark'): void {
  void ensureMermaidReady(resolved).catch(() => {
    // Warmup failure is non-fatal; render path will retry.
  })
}

export { mermaid }
