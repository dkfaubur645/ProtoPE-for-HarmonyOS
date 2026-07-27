import {
  buildStructuredHistorySummary,
  buildTurnSummaries
} from '@shared/ai/historySummary'
import { summarizeHistory, assembleLLMMessages, buildFileContextPrompt } from '@shared/ai/prompts'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// ---------- 构造一段足够长的会话 ----------
const FILES_LOGIN = `<files>
  <file path="login.html"><!DOCTYPE html><html><body><h1>Login</h1></body></html></file>
</files>`

const FILES_DASHBOARD = `<files>
  <file path="dashboard.html"><!DOCTYPE html><html><body><h1>Dashboard</h1></body></html></file>
  <file path="styles.css">.btn { color: red; }</file>
</files>`

const history = [
  { role: 'user' as const, content: '帮我做一个登录页' },
  { role: 'assistant' as const, content: `好的，下面是登录页。${FILES_LOGIN}` },
  { role: 'user' as const, content: '把按钮颜色改成蓝色' },
  { role: 'assistant' as const, content: '已修改样式' },
  { role: 'user' as const, content: '再添加一个仪表盘页面' },
  { role: 'assistant' as const, content: `好的，新增仪表盘页面。${FILES_DASHBOARD}` },
  { role: 'user' as const, content: '搜索框放右上角' },
  { role: 'assistant' as const, content: '已调整搜索框' },
  { role: 'user' as const, content: '订单列表呢？' },
  { role: 'assistant' as const, content: '订单列表暂时未实现' },
  { role: 'user' as const, content: '加一个用户管理菜单' },
  { role: 'assistant' as const, content: '已添加用户管理菜单' }
]

// ---------- buildTurnSummaries ----------
const turns = buildTurnSummaries(history)
assert('summaries: 6 个 user turn', turns.length === 6, String(turns.length))

const turnWithLogin = turns.find((t) => t.topic.includes('登录'))
assert('topic 抽取到"登录"', turnWithLogin !== undefined)

const dashboardTurn = turns.find((t) => t.writtenFiles.includes('dashboard.html'))
assert(
  '写入文件抽取：dashboard.html',
  dashboardTurn !== undefined,
  JSON.stringify(dashboardTurn?.writtenFiles ?? [])
)

const loginTurn = turns.find((t) => t.writtenFiles.includes('login.html'))
assert('写入文件抽取：login.html', loginTurn !== undefined)

assert(
  'action 抽取：含"添加"',
  turns.some((t) => t.action === '添加')
)
assert(
  'action 抽取：含"改"',
  turns.some((t) => t.action === '改')
)

// ---------- buildStructuredHistorySummary ----------
const summary = buildStructuredHistorySummary(history)
assert(
  'summary: 含 ## 会话进展',
  summary.includes('## 会话进展')
)
assert(
  'summary: 含登录条目',
  summary.includes('登录')
)
assert(
  'summary: 含 dashboard.html',
  summary.includes('dashboard.html')
)
assert(
  'summary: 含涉及文件清单',
  summary.includes('### 涉及过的项目文件') && summary.includes('login.html')
)
assert(
  'summary: 不含旧拼接式的 "Previous topics discussed"',
  !summary.includes('Previous topics discussed')
)

// ---------- summarizeHistory 接入：> 10 条触发 ----------
const triggered = summarizeHistory(history)
assert('history > 10 → 触发结构化摘要', triggered.length > 0 && triggered.includes('## 会话进展'))

const notTriggered = summarizeHistory(history.slice(0, 8))
assert('history ≤ 10 → 不触发', notTriggered === '')

// ---------- assembleLLMMessages: memorySummary 注入 ----------
const messages = assembleLLMMessages({
  history: history.slice(-6),
  userMessage: '继续改一下',
  attachedFiles: [],
  projectFiles: [],
  memorySummary: triggered
})

const memoryMsg = messages.find((m) => m.role === 'system' && m.content.includes('Conversation Memory'))
assert(
  'assemble: memory 注入为单独 system message',
  memoryMsg !== undefined && memoryMsg.content.includes('## 会话进展')
)

// ---------- contextBudget 透传 ----------
const projectFiles = [
  { path: 'index.html', content: '<html>' + 'x'.repeat(5000) + '</html>' },
  { path: 'styles.css', content: 'a' + 'b'.repeat(5000) },
  { path: 'large.html', content: '<html>' + 'y'.repeat(20000) + '</html>' }
]

// large.html 不是当前预览，按设计走 outline；测试预算大小对 *outline 数量* 的影响
const fitsAll = buildFileContextPrompt([], projectFiles, '/abs/index.html', 100_000)
const trimmed = buildFileContextPrompt([], projectFiles, '/abs/index.html', 8_000)
assert(
  'budget 大 → index.html / styles.css 完整发送',
  fitsAll.includes('### index.html') && fitsAll.includes('### styles.css')
)
assert(
  '非当前预览页 large.html 走 outline（不论预算）',
  fitsAll.includes('outline only') && fitsAll.includes('### large.html')
)
assert(
  'budget 小 → 报告剩余文件被截掉',
  trimmed.length < fitsAll.length,
  `trimmed=${trimmed.length}, full=${fitsAll.length}`
)

// ---------- 空历史不崩 ----------
assert('空历史返回空字符串', buildStructuredHistorySummary([]) === '')

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
