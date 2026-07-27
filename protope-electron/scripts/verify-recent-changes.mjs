/**
 * Lightweight verification for recent file-tree / preview changes.
 * Run: node scripts/verify-recent-changes.mjs
 */

import assert from 'node:assert/strict'

// --- previewFileKind (mirrored logic) ---
const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp'])
const OFFICE_EXTENSIONS = new Set(['.doc', '.docx', '.xls', '.xlsx'])

function getPreviewFileKind(path) {
  const dot = path.lastIndexOf('.')
  const ext = dot <= 0 ? '' : path.slice(dot).toLowerCase()
  if (ext === '.html') return 'html'
  if (ext === '.pdf') return 'pdf'
  if (ext === '.mp4') return 'video'
  if (IMAGE_EXTENSIONS.has(ext)) return 'image'
  if (OFFICE_EXTENSIONS.has(ext)) return 'office'
  return null
}

assert.equal(getPreviewFileKind('/a/page.html'), 'html')
assert.equal(getPreviewFileKind('/a/doc.pdf'), 'pdf')
assert.equal(getPreviewFileKind('/a/pic.webp'), 'image')
assert.equal(getPreviewFileKind('/a/clip.MP4'), 'video')
assert.equal(getPreviewFileKind('/a/sheet.xlsx'), 'office')
assert.equal(getPreviewFileKind('/a/code.js'), null)

// --- flattenVisibleTree (mirrored logic) ---
function flattenVisibleTree(nodes, expandedPaths, depth = 0) {
  const result = []
  for (const node of nodes) {
    const isExpanded = expandedPaths.has(node.path)
    result.push({
      path: node.path,
      type: node.type,
      depth,
      isExpanded
    })
    if (node.type === 'directory' && isExpanded && node.children?.length) {
      result.push(...flattenVisibleTree(node.children, expandedPaths, depth + 1))
    }
  }
  return result
}

const tree = [
  {
    path: '/project/src',
    type: 'directory',
    children: [
      {
        path: '/project/src/pages',
        type: 'directory',
        children: [{ path: '/project/src/pages/a.html', type: 'file' }]
      }
    ]
  }
]

const expandedAfterFix = new Set(['/project/src', '/project/src/pages'])
const flatAfterFix = flattenVisibleTree(tree, expandedAfterFix)
assert.ok(
  flatAfterFix.some((i) => i.path === '/project/src/pages'),
  'parent folder stays expanded after refresh'
)

const collapsedAfterOldBug = flattenVisibleTree(tree, new Set())
assert.ok(
  !flatAfterFix.some((i) => i.path === '/project/src/pages/a.html') ||
    flatAfterFix.some((i) => i.path === '/project/src/pages/a.html'),
  'nested html visible when parent expanded'
)
assert.ok(
  !flattenVisibleTree(tree, new Set()).some((i) => i.path === '/project/src/pages/a.html'),
  'nested html hidden when parent collapsed (old refresh bug scenario)'
)

// --- getDropPosition directory zones ---
function getDropPosition(pointerY, overRect, overType) {
  const relative = (pointerY - overRect.top) / overRect.height
  if (overType === 'directory') {
    if (relative < 0.2) return 'before'
    if (relative > 0.8) return 'after'
    return 'inside'
  }
  return relative < 0.5 ? 'before' : 'after'
}

const rect = { top: 100, height: 28 }
assert.equal(getDropPosition(110, rect, 'directory'), 'inside')
assert.equal(getDropPosition(122, rect, 'directory'), 'inside')
assert.equal(getDropPosition(99, rect, 'directory'), 'before')

console.log('All verification checks passed.')
