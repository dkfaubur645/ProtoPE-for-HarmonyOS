import { validateGeneratedPath } from '@shared/ai/pathSecurity'
import { isStubGeneratedContent } from '@shared/ai/fileContentValidation'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

const root = '/tmp/test-project'

// 允许的文本资源
const allowed = [
  'index.html',
  'styles.css',
  'script.js',
  'assets/icons/menu.svg',
  'assets/data/users.json',
  'assets/docs/changelog.md',
  'assets/data/list.csv',
  'README.txt',
  'config.xml',
  'pages/login.html'
]
for (const p of allowed) {
  const v = validateGeneratedPath(root, p)
  assert(`allow: ${p}`, v.ok, v.error)
}

// 二进制类型必须被拒
const binaries = [
  'hero.png',
  'banner.jpg',
  'photo.jpeg',
  'pic.webp',
  'icon.gif',
  'logo.ico',
  'font.woff',
  'font.woff2',
  'font.ttf',
  'audio.mp3',
  'video.mp4',
  'doc.pdf',
  'sheet.xlsx'
]
for (const p of binaries) {
  const v = validateGeneratedPath(root, p)
  assert(`reject binary: ${p}`, !v.ok, v.error)
  assert(
    `binary error mentions inline svg or upload: ${p}`,
    !!v.error && (v.error.includes('inline SVG') || v.error.includes('禁止生成'))
  )
}

// 其他不允许的扩展
const other = ['app.ts', 'main.py', 'server.go', 'shell.sh', 'exec.exe']
for (const p of other) {
  const v = validateGeneratedPath(root, p)
  assert(`reject other: ${p}`, !v.ok)
}

// 受保护目录依然拒绝
assert(
  'reject node_modules path',
  !validateGeneratedPath(root, 'node_modules/x.js').ok
)
assert(
  'reject src/ path',
  !validateGeneratedPath(root, 'src/index.html').ok
)
assert(
  'reject .protope/ path',
  !validateGeneratedPath(root, '.protope/foo.json').ok
)
assert(
  'reject path traversal',
  !validateGeneratedPath(root, '../escape.html').ok
)

// 嵌套子目录路径
const nested = validateGeneratedPath(root, 'assets/icons/menu/main.svg')
assert('allow deeply nested asset', nested.ok, nested.error)

// stub 校验：svg / json 也走规则
assert('stub: empty svg', isStubGeneratedContent('a.svg', '<svg></svg>'))
assert(
  'valid svg',
  !isStubGeneratedContent(
    'a.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="10"/></svg>'
  )
)
assert('stub: invalid json', isStubGeneratedContent('a.json', '{ invalid'))
assert('valid json', !isStubGeneratedContent('a.json', '{"a": 1, "b": [1,2]}'))
assert('stub: short md', isStubGeneratedContent('a.md', 'x'))
assert('valid md', !isStubGeneratedContent('a.md', '# Title\n\ncontent here'))

const failed = results.filter((c) => !c.pass)
if (failed.length > 0) {
  console.log('\n=== FAILED:', failed.length, '/', results.length)
  process.exit(1)
} else {
  console.log('\n=== ALL PASS:', results.length)
}
