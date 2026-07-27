import {
  shouldRequirePlanConfirmation,
  buildPlanOnlyInstruction,
  parsePlanContent,
  detectPlanMode,
  buildFollowUpGenerationInstruction
} from '@shared/ai/planConfirmation'

type Case = { name: string; pass: boolean; detail?: string }
const results: Case[] = []
function assert(name: string, pass: boolean, detail?: string) {
  results.push({ name, pass, detail })
  console.log(pass ? 'PASS' : 'FAIL', name, detail ?? '')
}

// 触发条件
assert('短消息 → false', !shouldRequirePlanConfirmation('做个登录页'))
assert('单行长描述 ≥ 220 → true', shouldRequirePlanConfirmation('a'.repeat(230)))

const multiLine = ['第一行需求', '第二行需求', '第三行需求', '第四行需求', '第五行需求', '第六行需求'].join('\n')
assert('6 行 → true', shouldRequirePlanConfirmation(multiLine))

const enumText = `请帮我做一个后台管理系统：
1. 登录页
2. 首页 dashboard
3. 用户管理`
assert('3 个枚举项 → true', shouldRequirePlanConfirmation(enumText))

const keywordText = '我需要一个完整的页面流程，包括登录页面、注册页面、首页 dashboard 等模块功能'
assert('多关键字 + 40字 → true', shouldRequirePlanConfirmation(keywordText))

// 短关键字不触发
assert(
  '"做个页面" → false（太短）',
  !shouldRequirePlanConfirmation('做个页面')
)

// buildPlanOnlyInstruction
const wrapped = buildPlanOnlyInstruction(enumText)
assert('plan-only 指令包含 mode=plan 标记', wrapped.includes('protope:mode=plan'))
assert('plan-only 指令包含 requirements', wrapped.includes('<requirements>'))
assert('plan-only 指令禁止 files', wrapped.includes('绝对不要') && wrapped.includes('<files>'))

// parsePlanContent
const sample = `用户的需求已梳理如下：

<requirements>
  <item>登录页支持账密与短信验证码</item>
  <item>首页 dashboard 展示数据看板</item>
  <item>用户管理支持增删改查</item>
</requirements>

<plan>
  <task id="1" files="login.html,styles.css">实现登录入口（账密 + 短信）</task>
  <task id="2" files="index.html">实现首页数据看板</task>
  <task id="3" files="users.html">实现用户管理列表</task>
</plan>

<!-- protope:mode=plan -->`

const parsed = parsePlanContent(sample)
assert('parsed.hasPlanMode', parsed.hasPlanMode)
assert('detectPlanMode', detectPlanMode(sample))
assert('parsed 3 requirements', parsed.requirements.length === 3)
assert(
  '第一个 requirement 正确',
  parsed.requirements[0] === '登录页支持账密与短信验证码'
)
assert('parsed 3 plan tasks', parsed.plan.length === 3)
assert(
  '第一个 task files 正确',
  parsed.plan[0].files?.join(',') === 'login.html,styles.css'
)
assert(
  '第一个 task label 正确',
  parsed.plan[0].label === '实现登录入口（账密 + 短信）'
)

// 缺少 mode marker 但有结构化块
const noMarker = `<requirements><item>a</item></requirements>
<plan><task>x</task></plan>`
assert('无 marker 仍可检测', detectPlanMode(noMarker))

// 完全没有 plan
const noPlan = '我已经为你梳理了需求，下面开始写代码……'
const parsedNoPlan = parsePlanContent(noPlan)
assert(
  '没有 plan → hasPlanMode false',
  !parsedNoPlan.hasPlanMode
)
assert('没有 plan → 0 reqs', parsedNoPlan.requirements.length === 0)

// followUp
const followUp = buildFollowUpGenerationInstruction(
  enumText,
  parsed.requirements,
  parsed.plan
)
assert('followUp 包含原始消息', followUp.includes('登录页'))
assert(
  'followUp 包含 mode=generate 标记说明',
  followUp.includes('protope:mode=generate')
)
assert('followUp 列出 plan', followUp.includes('实现登录入口'))

// 关键回归测试：followUp 不应再次触发 plan-only
// followUp 包含 "[系统模式：执行已确认的计划" 标记
assert(
  'followUp 包含系统标记（防重复 plan-only）',
  followUp.includes('[系统模式：执行已确认的计划')
)

// followUp 自身很长但不应再触发 shouldRequirePlanConfirmation
// 因为 maybeWrapUserMessageForPlanOnly 会检测系统标记
// 此处直接验证标记存在即可（实际逻辑在 aiChatStream 中）

const failed = results.filter((c) => !c.pass)
if (failed.length > 0) {
  console.log('\n=== FAILED:', failed.length, '/', results.length)
  process.exit(1)
} else {
  console.log('\n=== ALL PASS:', results.length)
}
