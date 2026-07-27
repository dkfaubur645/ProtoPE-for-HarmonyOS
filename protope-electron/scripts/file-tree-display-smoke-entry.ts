import { filterTreeForDisplay } from '../src/renderer/components/file-tree/tree-utils'
import type { FileTreeNode } from '../src/shared/types/file-tree'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

function makeFile(name: string, ext: string): FileTreeNode {
  return {
    id: name,
    name,
    path: `/p/${name}`,
    type: 'file',
    extension: ext
  } as FileTreeNode
}
function makeDir(name: string, children: FileTreeNode[]): FileTreeNode {
  return {
    id: name,
    name,
    path: `/p/${name}`,
    type: 'directory',
    children
  } as FileTreeNode
}

const tree: FileTreeNode[] = [
  makeFile('index.html', '.html'),
  makeFile('styles.css', '.css'),
  makeFile('script.js', '.js'),
  makeDir('assets', [
    makeFile('users.json', '.json'),
    makeFile('menu.svg', '.svg'),
    makeFile('hero.png', '.png')
  ]),
  makeDir('pages', [
    makeFile('login.html', '.html'),
    makeFile('admin.html', '.html')
  ]),
  makeDir('empty-non-html', [
    makeFile('data.csv', '.csv')
  ])
]

// 默认（htmlOnly: false）
const fullView = filterTreeForDisplay(tree, {})
assert('default 显示全部根节点 6 个', fullView.length === 6)

// htmlOnly
const htmlOnly = filterTreeForDisplay(tree, { htmlOnly: true })
const rootHtml = htmlOnly.filter((n) => n.type === 'file').map((n) => n.name)
assert('htmlOnly: 根只剩 index.html', rootHtml.length === 1 && rootHtml[0] === 'index.html')

// pages 文件夹下应保留（含 html 子项）
const pagesNode = htmlOnly.find((n) => n.name === 'pages')
assert('htmlOnly: pages 文件夹保留', !!pagesNode)
assert(
  'htmlOnly: pages 下 2 个 html',
  pagesNode?.children?.length === 2 &&
    pagesNode.children?.every((c) => c.name.endsWith('.html'))
)

// assets 文件夹内 svg/json/png 全部被过滤后为空 → 文件夹应隐藏
const assetsNode = htmlOnly.find((n) => n.name === 'assets')
assert('htmlOnly: assets 文件夹被隐藏（无 html 子项）', !assetsNode)
const emptyNode = htmlOnly.find((n) => n.name === 'empty-non-html')
assert('htmlOnly: 非 html 子项目录被隐藏', !emptyNode)

const failed = results.filter((c) => !c.pass)
if (failed.length > 0) {
  console.log('\n=== FAILED:', failed.length, '/', results.length)
  process.exit(1)
} else {
  console.log('\n=== ALL PASS:', results.length)
}
