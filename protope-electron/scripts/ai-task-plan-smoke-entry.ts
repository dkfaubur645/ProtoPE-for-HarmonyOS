import { isComplexGenerationRequest } from '@shared/ai/complexRequest'
import {
  applyWrittenFilesToTasks,
  applyStreamingFilesToTasks,
  finalizeTaskStatuses,
  countCompletedTasks
} from '@shared/ai/taskProgress'
import {
  buildFallbackTasksFromFiles,
  mergePlanTasksWithPrevious,
  parsePlanTasks
} from '@shared/ai/taskParser'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// ---------- isComplexGenerationRequest ----------
assert('"做个登录页" → simple', isComplexGenerationRequest('做个登录页') === false)
assert(
  '"再加个登录页和注册页" → complex（"和"作并列）',
  isComplexGenerationRequest('再加个登录页和注册页') ||
    isComplexGenerationRequest('再加一个登录页和一个注册页')
)
assert(
  '"拆分为登录页和注册页" → complex',
  isComplexGenerationRequest('拆分为登录页和注册页')
)
assert(
  '"三个页面" → complex (数量+页面)',
  isComplexGenerationRequest('我要三个页面')
)
assert(
  '"两个模块" → complex',
  isComplexGenerationRequest('做两个模块')
)
assert(
  '"重构样式" → complex',
  isComplexGenerationRequest('重构样式')
)
assert(
  '"split into multiple pages" → complex',
  isComplexGenerationRequest('split into multiple pages')
)
assert(
  '"加搜索框，同时改下标题颜色" → complex (并列+长度)',
  isComplexGenerationRequest('加搜索框，同时改下标题颜色')
)
assert(
  '长描述（>30字） → complex',
  isComplexGenerationRequest(
    '我想做一个适合移动端的电商首页，要有顶部搜索条和底部 tab bar 还要有商品列表'
  )
)
assert(
  '"在按钮旁加个图标" → simple',
  isComplexGenerationRequest('在按钮旁加个图标') === false
)
assert(
  '空字符串 → false',
  isComplexGenerationRequest('') === false
)

// ---------- fuzzy 任务匹配 ----------
const tasksWithoutFiles = [
  { id: '1', label: '创建登录页', status: 'pending' as const },
  { id: '2', label: '创建注册页', status: 'pending' as const },
  { id: '3', label: '更新共享样式', status: 'pending' as const }
]

const written1 = applyWrittenFilesToTasks(tasksWithoutFiles, ['login.html'])
assert(
  '"创建登录页" 通过中文别名匹配到 login.html',
  written1[0].status === 'completed',
  JSON.stringify(written1[0])
)
assert(
  '"创建注册页" 未写入注册文件 → 仍 pending',
  written1[1].status === 'pending'
)

const written2 = applyWrittenFilesToTasks(tasksWithoutFiles, [
  'login.html',
  'register.html',
  'styles.css'
])
assert(
  '全部别名匹配 → 全部 completed',
  written2.every((t) => t.status === 'completed'),
  JSON.stringify(written2.map((t) => t.status))
)

// ---------- 显式 files 优先于 fuzzy ----------
const explicitTasks = [
  { id: '1', label: '随便写个名字', files: ['pages/foo.html'], status: 'pending' as const }
]
const writtenExplicit = applyWrittenFilesToTasks(explicitTasks, ['pages/foo.html'])
assert(
  '显式 files 匹配优先生效',
  writtenExplicit[0].status === 'completed'
)

const writtenNoMatch = applyWrittenFilesToTasks(explicitTasks, ['login.html'])
assert(
  '显式 files 没匹配到 → 仍 pending（不被 fuzzy 覆盖）',
  writtenNoMatch[0].status === 'pending'
)

// ---------- streaming 阶段匹配 ----------
const streamRunning = applyStreamingFilesToTasks(tasksWithoutFiles, ['login.html'])
assert(
  '流式中 login.html 出现 → "创建登录页" 进入 running',
  streamRunning[0].status === 'running'
)

// ---------- mergePlanTasksWithPrevious ----------
const previousItems = [
  { id: '1', label: '旧标签', status: 'running' as const, files: ['a.html'] }
]
const merged = mergePlanTasksWithPrevious(
  [{ id: '1', label: '新标签', files: ['a.html', 'b.html'] }],
  previousItems
)
assert(
  'merge: 保留 previous status，但用新 label 和 files',
  merged[0].status === 'running' &&
    merged[0].label === '新标签' &&
    merged[0].files?.length === 2
)

// ---------- parsePlanTasks: files= 可选 ----------
const planText = `<plan>
  <task id="1" files="index.html">重做首页</task>
  <task id="2">调研用户需求</task>
  <task id="3" files="login.html, register.html">创建登录和注册</task>
</plan>`
const parsed = parsePlanTasks(planText)
assert(
  'parsePlanTasks: 3 个 task',
  parsed.length === 3,
  JSON.stringify(parsed.map((t) => t.id))
)
assert(
  'parsePlanTasks: 第二个 task files 为空数组',
  parsed[1].files.length === 0
)
assert(
  'parsePlanTasks: 第三个 task 拆分 2 个文件',
  parsed[2].files.length === 2 && parsed[2].files.includes('login.html')
)

// ---------- buildFallbackTasksFromFiles ----------
const fallback = buildFallbackTasksFromFiles(['index.html', 'styles.css'])
assert(
  'fallback: 每个文件一个 task',
  fallback.length === 2 && fallback[0].files?.[0] === 'index.html'
)

// ---------- finalize ----------
const finalized = finalizeTaskStatuses(tasksWithoutFiles, 'completed')
assert(
  'finalize completed: 全部完成',
  finalized.every((t) => t.status === 'completed')
)

const finalizedFail = finalizeTaskStatuses(
  [
    { id: '1', label: 'a', status: 'running' as const },
    { id: '2', label: 'b', status: 'pending' as const },
    { id: '3', label: 'c', status: 'completed' as const }
  ],
  'failed'
)
assert(
  'finalize failed: running → failed, pending 保留, completed 保留',
  finalizedFail[0].status === 'failed' &&
    finalizedFail[1].status === 'pending' &&
    finalizedFail[2].status === 'completed'
)

// ---------- countCompletedTasks ----------
assert(
  'count completed',
  countCompletedTasks([
    { id: '1', label: 'a', status: 'completed' as const },
    { id: '2', label: 'b', status: 'pending' as const },
    { id: '3', label: 'c', status: 'completed' as const }
  ]) === 2
)

const failed = results.filter((r) => !r.pass)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length > 0) {
  console.error('FAILURES:', failed)
  process.exit(1)
}
