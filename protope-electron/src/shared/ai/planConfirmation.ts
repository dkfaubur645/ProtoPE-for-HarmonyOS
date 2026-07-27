/**
 * Patch 10 — 长输入两轮制（plan-only mode）
 *
 * 当用户消息超过阈值或包含多需求时，让模型先返回需求梳理 + plan，
 * 用户确认后再触发第二轮生成代码。
 */

const PLAN_TRIGGER_LENGTH = 220
const PLAN_TRIGGER_LINE_COUNT = 6

const MULTI_REQUIREMENT_HINTS = [
  /\b\d+\s*[、.,]/,
  /（\s*\d+\s*）/,
  /\(\s*\d+\s*\)/,
  /[一二三四五六七八九十]+[、.,]/
]

const PLAN_KEYWORDS = [
  '页面',
  '功能',
  '模块',
  '需求',
  '流程',
  '步骤',
  '规划',
  '系统',
  '后台',
  '设计稿',
  'PPT',
  'ppt',
  '课件',
  '幻灯片',
  '演讲',
  '演示',
  '上一页',
  '下一页',
  '首页',
  '目录',
  '缩略图',
  '翻页'
]

const COURSEWARE_PLAN_KEYWORDS = [
  'PPT',
  'ppt',
  '课件',
  '幻灯片',
  '演讲',
  '演示',
  '课程',
  '教学',
  '章节',
  '上一页',
  '下一页',
  '目录缩略图',
  '缩略图',
  '翻页'
]

/**
 * 判断是否需要走"先 plan 后生成"的两轮制。
 *
 * 触发条件（任一）：
 * 1. 输入长度 ≥ 220 字符
 * 2. 输入行数 ≥ 6
 * 3. 输入包含多个有序列表项（1. / 1、 / （1） / 一、 等）
 * 4. 同时包含 ≥ 2 个 PLAN_KEYWORDS 关键字
 */
export function shouldRequirePlanConfirmation(userMessage: string): boolean {
  const text = userMessage.trim()
  if (!text) return false

  if (text.length >= PLAN_TRIGGER_LENGTH) return true

  const lineCount = text.split(/\n+/).filter((line) => line.trim().length > 0).length
  if (lineCount >= PLAN_TRIGGER_LINE_COUNT) return true

  const enumerationHits = MULTI_REQUIREMENT_HINTS.filter((re) => re.test(text)).length
  if (enumerationHits > 0) {
    const enumerationCount = countEnumerationItems(text)
    if (enumerationCount >= 3) return true
  }

  const coursewareHits = COURSEWARE_PLAN_KEYWORDS.filter((kw) => text.includes(kw)).length
  const hasGenerationIntent = /生成|创建|制作|新增|追加|添加|改成|优化|build|create|generate|make|add|update/i.test(text)
  if (coursewareHits >= 2 && text.length >= 12) return true
  if (coursewareHits >= 1 && hasGenerationIntent && text.length >= 4) return true
  if (coursewareHits >= 1 && text.length >= 40) return true

  const keywordHits = PLAN_KEYWORDS.filter((kw) => text.includes(kw)).length
  if (keywordHits >= 3 && text.length >= 40) return true
  if (keywordHits >= 2 && text.length >= 60) return true

  return false
}

function countEnumerationItems(text: string): number {
  let count = 0
  const lines = text.split(/\n+/)
  for (const line of lines) {
    const stripped = line.trim()
    if (/^(\d+[、.,)]|\(\d+\)|（\d+）|[一二三四五六七八九十]+[、.])\s*\S/.test(stripped)) {
      count++
    }
  }
  if (count === 0) {
    const inlineMatches = text.match(/\b\d+[、.,]\s*[\u4e00-\u9fa5A-Za-z]/g)
    if (inlineMatches) count = inlineMatches.length
  }
  return count
}

/**
 * 构建 plan-only 模式的指令，追加到用户消息末尾。
 */
export function buildPlanOnlyInstruction(userMessage: string): string {
  return `${userMessage}

---
**[系统模式：仅梳理需求 + 计划，禁止生成代码]**

由于上述需求较为复杂，请你**只**做两件事：

1. 用 \`<requirements>\` 块列出你理解到的所有用户需求（最多 8 条，每条 ≤ 30 字）
2. 用 \`<plan>\` 块列出 2–8 个具体可执行的任务（label ≤ 30 字，可包含 files 属性）

如果需求涉及生成/修改页面，请默认按 PPT/课件式布局规划，而不是普通滚动网页：
- 先规划预计幻灯片页数、每页主题和内容分配
- 明确每页都有页头（章节/标题/副标题/当前主题）和页脚（目录、首页、上一页、下一页、页码）
- 明确目录缩略图面板的结构与跳转方式
- 内容较多时必须拆分到更多 slide，禁止规划成长页面滚动展示

格式示例：
\`\`\`xml
<requirements>
  <item>生成 6 页产品介绍课件</item>
  <item>每页包含页头页脚和翻页导航</item>
  <item>目录按钮展示所有页面缩略图</item>
</requirements>

<plan>
  <task id="1" files="index.html">规划 6 张幻灯片结构</task>
  <task id="2" files="index.html">实现页头页脚与目录缩略图</task>
  <task id="3" files="styles.css,script.js">实现全屏布局与翻页交互</task>
</plan>
\`\`\`

要求：
- **绝对不要**输出 \`<files>\` 代码块（即使是空 file 也不行）
- **绝对不要**输出任何 HTML/CSS/JS 源码
- 可以在 plan 前用 2-3 句话简述你的整体理解
- 必须以这一行结尾：\`<!-- protope:mode=plan -->\`

用户看到你的梳理与计划后，会点击"确认开始生成"按钮触发第二轮请求，届时再产出代码。`
}

export interface ParsedPlanRequirements {
  requirements: string[]
  plan: Array<{ id?: string; label: string; files?: string[] }>
  hasPlanMode: boolean
}

const REQUIREMENTS_BLOCK_REGEX = /<requirements[^>]*>([\s\S]*?)<\/requirements>/i
const REQUIREMENT_ITEM_REGEX = /<item[^>]*>([\s\S]*?)<\/item>/gi
const PLAN_BLOCK_REGEX = /<plan[^>]*>([\s\S]*?)<\/plan>/i
const PLAN_TASK_REGEX = /<task(\s+[^>]*)?>([\s\S]*?)<\/task>/gi
const TASK_ID_ATTR_RE = /id=["']([^"']+)["']/i
const TASK_FILES_ATTR_RE = /files=["']([^"']+)["']/i
const PLAN_MODE_MARKER_RE = /<!--\s*protope:mode=plan\s*-->/i

export function detectPlanMode(text: string): boolean {
  if (PLAN_MODE_MARKER_RE.test(text)) return true
  if (REQUIREMENTS_BLOCK_REGEX.test(text) && PLAN_BLOCK_REGEX.test(text)) return true
  return false
}

export function parsePlanContent(text: string): ParsedPlanRequirements {
  const hasPlanMode = detectPlanMode(text)
  const requirements: string[] = []
  const plan: ParsedPlanRequirements['plan'] = []

  const reqMatch = REQUIREMENTS_BLOCK_REGEX.exec(text)
  if (reqMatch) {
    const itemRe = new RegExp(REQUIREMENT_ITEM_REGEX.source, 'gi')
    let m: RegExpExecArray | null
    while ((m = itemRe.exec(reqMatch[1])) !== null) {
      const label = m[1].trim().replace(/\s+/g, ' ')
      if (label) requirements.push(label)
    }
  }

  const planMatch = PLAN_BLOCK_REGEX.exec(text)
  if (planMatch) {
    const taskRe = new RegExp(PLAN_TASK_REGEX.source, 'gi')
    let m: RegExpExecArray | null
    while ((m = taskRe.exec(planMatch[1])) !== null) {
      const attrs = m[1] ?? ''
      const idMatch = TASK_ID_ATTR_RE.exec(attrs)
      const filesMatch = TASK_FILES_ATTR_RE.exec(attrs)
      const label = m[2].trim().replace(/\s+/g, ' ')
      if (!label) continue
      plan.push({
        id: idMatch?.[1],
        label,
        files: filesMatch?.[1]
          ?.split(',')
          .map((f) => f.trim())
          .filter(Boolean)
      })
    }
  }

  return { requirements, plan, hasPlanMode }
}

/**
 * 第二轮生成时使用的指令：携带上一轮 plan 上下文。
 */
export function buildFollowUpGenerationInstruction(
  originalUserMessage: string,
  requirements: string[],
  plan: Array<{ label: string; files?: string[] }>
): string {
  const reqLines = requirements.map((r, i) => `${i + 1}. ${r}`).join('\n')
  const planLines = plan
    .map((t, i) => {
      const files = t.files?.length ? ` (files: ${t.files.join(', ')})` : ''
      return `${i + 1}. ${t.label}${files}`
    })
    .join('\n')

  return `${originalUserMessage}

---
**[系统模式：执行已确认的计划，生成代码]**

用户在上一轮已确认以下需求与计划，请严格按照计划生成完整代码：

## 已确认的需求
${reqLines || '（无）'}

## 已确认的执行计划
${planLines || '（无）'}

生成时必须保持 PPT/课件式布局硬约束：
- \`html\`、\`body\`、主 deck/root 容器固定为 100vw × 100vh，并使用 \`overflow: hidden\`
- 禁止依赖页面上下滚动展示内容；内容超出一页时拆成更多 \`<section class="slide">\`
- 每页撑满演示内容区，避免网页式居中窄栏和两侧大留白
- 每页必须有页头和页脚；页脚包含目录缩略图入口、首页、上一页、下一页和页码
- \`script.js\` 应实现首页、上一页、下一页、跳转到指定页、目录展开关闭和键盘翻页

请输出 XML \`<files>\` 块，包含计划中所有文件的完整源码。
末尾必须加上结束标记：\`<!-- protope:mode=generate -->\``
}
