import postcss, { type AtRule, type ChildNode, type Container, type Rule } from 'postcss'

/**
 * Merge AI-generated CSS into an existing CSS file at the SELECTOR / AT-RULE level
 * so the AI doesn't have to re-emit every rule of the existing stylesheet.
 *
 * Strategy:
 * - Parse both old + new.
 * - Build a key for every top-level child:
 *   - Rule           -> `rule:<selector>`     (selectors normalized + sorted)
 *   - @media         -> `media:<params>:<inner selectors signature>`
 *   - @supports      -> `supports:<params>:<inner selectors signature>`
 *   - @keyframes     -> `keyframes:<name>`
 *   - @font-face     -> `fontface:<src>`     (or hash of decls if no src)
 *   - @import        -> `import:<params>`
 *   - other at-rules -> `at:<name>:<params>:<inner signature>`
 * - For each child of the new root in order:
 *   - If old has a child with the same key, replace it in-place (new wins).
 *   - Otherwise append the new child to the result.
 * - For each old child whose key is NOT touched by the new root, keep it (preserve user data).
 *
 * On any parse failure -> return the new CSS unchanged (matches legacy behavior).
 */

function normalizeSelectorList(selector: string): string {
  return selector
    .split(',')
    .map((part) => part.trim().replace(/\s+/g, ' '))
    .filter(Boolean)
    .sort()
    .join(',')
}

function ruleKey(node: Rule): string {
  return `rule:${normalizeSelectorList(node.selector)}`
}

/** Build a stable signature from inner top-level rule selectors (used for grouping at-rules). */
function innerSelectorsSignature(container: Container): string {
  const selectors: string[] = []
  container.walkRules((rule) => {
    if (rule.parent && rule.parent !== container) return
    selectors.push(normalizeSelectorList(rule.selector))
  })
  selectors.sort()
  return selectors.join('|')
}

function atRuleKey(node: AtRule): string {
  const name = node.name.toLowerCase()
  const params = (node.params || '').trim().replace(/\s+/g, ' ')

  if (name === 'keyframes' || name === '-webkit-keyframes') {
    return `keyframes:${params}`
  }
  if (name === 'media') {
    return `media:${params}:${innerSelectorsSignature(node)}`
  }
  if (name === 'supports') {
    return `supports:${params}:${innerSelectorsSignature(node)}`
  }
  if (name === 'font-face') {
    let src = ''
    node.walkDecls('src', (decl) => {
      src = decl.value
    })
    if (src) return `fontface:${src.replace(/\s+/g, ' ')}`
    const decls: string[] = []
    node.walkDecls((decl) => {
      decls.push(`${decl.prop}:${decl.value}`)
    })
    return `fontface:${decls.sort().join(';')}`
  }
  if (name === 'import') {
    return `import:${params}`
  }
  if (name === 'charset' || name === 'namespace') {
    return `${name}:${params}`
  }

  return `at:${name}:${params}:${innerSelectorsSignature(node)}`
}

function nodeKey(node: ChildNode): string | null {
  if (node.type === 'rule') return ruleKey(node as Rule)
  if (node.type === 'atrule') return atRuleKey(node as AtRule)
  return null
}

/**
 * Merge two CSS sources. If parsing either input fails, returns `newCss` as-is.
 */
export function mergeCssContent(oldCss: string, newCss: string): string {
  const oldTrimmed = (oldCss ?? '').trim()
  const newTrimmed = (newCss ?? '').trim()

  if (!oldTrimmed) return newCss
  if (!newTrimmed) return oldCss

  let oldRoot: ReturnType<typeof postcss.parse>
  let newRoot: ReturnType<typeof postcss.parse>
  try {
    oldRoot = postcss.parse(oldCss)
    newRoot = postcss.parse(newCss)
  } catch {
    return newCss
  }

  const newKeys = new Set<string>()
  for (const child of newRoot.nodes) {
    const key = nodeKey(child)
    if (key) newKeys.add(key)
  }

  const oldByKey = new Map<string, ChildNode>()
  const oldOrder: ChildNode[] = []
  for (const child of oldRoot.nodes) {
    const key = nodeKey(child)
    if (key) oldByKey.set(key, child)
    oldOrder.push(child)
  }

  // 1. Preserved old children (kept in their original order, skipping those replaced by new).
  const merged = postcss.root()
  for (const child of oldOrder) {
    const key = nodeKey(child)
    if (key && newKeys.has(key)) continue
    merged.append(child.clone())
  }

  // 2. Append new children (in their authored order). If a key existed in old, it was
  //    already skipped above, so the new version wins AND lands at the bottom (modern overrides).
  for (const child of newRoot.nodes) {
    merged.append(child.clone())
  }

  return merged.toString()
}

export const __test__ = { normalizeSelectorList, ruleKey, atRuleKey }
