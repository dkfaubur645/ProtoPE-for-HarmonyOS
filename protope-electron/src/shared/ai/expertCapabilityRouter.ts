import type { ExpertProfile } from '@shared/types/expert'
import type { GenerationExpertCapability, GenerationIntentType } from '@shared/types/ai'

export type ExpertCapabilityMatch = GenerationExpertCapability

interface BuiltinCapability {
  intentType: GenerationIntentType
  displayName: string
  keywords: string[]
  prompt: string
}

const BUILTIN_CAPABILITIES: BuiltinCapability[] = [
  {
    intentType: 'courseware-quiz',
    displayName: '课堂测验课件专家',
    keywords: ['课堂随堂测试', '随堂测试', '课堂测试', '测验', '小测', '练习题', '答题', 'quiz', 'test'],
    prompt: `## 专家能力：课堂测验课件创作
当前需求命中“课堂测验/随堂测试”类型。你必须以教学课件专家视角生成内容，但仍严格遵守 ProtoPE 页面生成规范、PPT 课件布局规范和 XML <files> 输出规范。
- 将测验拆成适合课堂演示的多张 slide：封面、规则说明、题目页、答案/解析页、总结页。
- 每道题建议独立成页或题目页 + 解析页，避免在一页堆叠大量题目。
- 题型可包含单选、多选、判断、填空或情景题；根据用户主题选择最合适的题型。
- 交互应适合课堂演示：选项点击反馈、显示答案、下一题/上一题、回到首页、目录缩略图。
- 文案应清晰、适合教学场景，题干、选项、答案和解析都要完整。`
  },
  {
    intentType: 'courseware-ppt',
    displayName: 'PPT 课件专家',
    keywords: ['PPT', 'ppt', '课件', '幻灯片', '演讲', '演示', '教学', '课程', '章节'],
    prompt: `## 专家能力：PPT 课件创作
当前需求命中“PPT/课件/演示”类型。你必须以课件设计专家视角组织内容，但仍严格遵守 ProtoPE 页面生成规范和 XML <files> 输出规范。
- 先按教学或演讲逻辑拆分 slide：封面、目录、章节页、内容页、总结页。
- 每页只承载一个清晰主题，内容过多时拆成更多 slide。
- 强化页头的章节/标题信息和页脚的演示导航，确保适合现场讲解。`
  },
  {
    intentType: 'admin-dashboard',
    displayName: 'B 端后台专家',
    keywords: ['后台', '管理端', '管理系统', '控制台', 'dashboard', '数据看板', '表格', '筛选', '权限'],
    prompt: `## 专家能力：B 端后台原型设计
当前需求命中“后台/管理系统”类型。你必须以 B 端产品和交互专家视角组织页面，但仍严格遵守 ProtoPE 页面生成规范和 PPT 课件布局规范。
- 优先使用清晰的信息架构：导航、筛选、指标卡、表格、状态、批量操作。
- 在固定演示视口内呈现完整后台场景，复杂内容拆成多个 slide 或独立页面。
- 提供真实可读的业务字段、状态、空状态和操作反馈。`
  },
  {
    intentType: 'mobile-app',
    displayName: '移动端体验专家',
    keywords: ['移动端', '手机', 'App', 'APP', '小程序', '底部导航', 'tabbar', 'iOS', 'Android'],
    prompt: `## 专家能力：移动端原型设计
当前需求命中“移动端/App/小程序”类型。你必须以移动端体验专家视角生成内容，但仍严格遵守 ProtoPE 页面生成规范和 PPT 课件布局规范。
- 在演示页中呈现手机设备画布或移动端关键界面，避免普通网页式宽屏堆叠。
- 关注底部导航、顶部栏、卡片列表、表单输入、触控反馈和安全区。
- 多流程内容拆成多张 slide，每张展示一个移动端场景。`
  },
  {
    intentType: 'data-visualization',
    displayName: '数据可视化专家',
    keywords: ['数据可视化', '图表', '统计', '趋势', '指标', '大屏', '报表', '可视化', 'echarts', 'chart'],
    prompt: `## 专家能力：数据可视化设计
当前需求命中“数据可视化/图表/报表”类型。你必须以数据可视化专家视角组织信息，但仍严格遵守 ProtoPE 页面生成规范和 PPT 课件布局规范。
- 优先展示指标卡、趋势图、分布图、排行、筛选条件和洞察结论。
- 图表数据使用演示 mock 数据，避免真实接口。
- 每页突出一个分析主题，复杂分析拆成多张 slide。`
  },
  {
    intentType: 'form-workflow',
    displayName: '表单流程专家',
    keywords: ['表单', '流程', '审批', '步骤', '提交', '校验', '注册', '登录', '填写', '向导'],
    prompt: `## 专家能力：表单与流程设计
当前需求命中“表单/流程/审批/向导”类型。你必须以流程体验专家视角生成内容，但仍严格遵守 ProtoPE 页面生成规范和 PPT 课件布局规范。
- 清晰展示步骤、输入项、校验反馈、确认页、成功/失败状态。
- 流程较长时拆成多个 slide 或页面，避免一页滚动塞满所有步骤。
- 交互按钮和状态反馈要完整可演示。`
  },
  {
    intentType: 'landing-page',
    displayName: '营销落地页专家',
    keywords: ['官网', '落地页', 'Landing', 'landing', '产品介绍', '品牌', '营销', '官网首页', '宣传页'],
    prompt: `## 专家能力：营销落地页设计
当前需求命中“官网/落地页/产品介绍”类型。你必须以营销和视觉设计专家视角生成内容，但仍严格遵守 ProtoPE 页面生成规范和 PPT 课件布局规范。
- 明确价值主张、核心卖点、目标用户、场景案例和行动按钮。
- 采用适合演示的满版视觉布局，内容较多时拆成多张 slide。
- 避免长网页滚动式落地页。`
  }
]

function normalizeText(text: string): string {
  return text.toLowerCase()
}

function scoreKeywords(text: string, keywords: string[]): number {
  const normalized = normalizeText(text)
  return keywords.reduce((score, keyword) => {
    const normalizedKeyword = normalizeText(keyword)
    return normalized.includes(normalizedKeyword) ? score + Math.max(1, normalizedKeyword.length) : score
  }, 0)
}

function buildExpertGenerationPrompt(expert: ExpertProfile): string {
  return `## 匹配到用户自定义专家：${expert.name}
请调用该专家能力辅助创作，但不要切换到专家咨询模式，也不要忽略 ProtoPE 页面生成规范。
专家提示词如下：
${expert.prompt}

执行要求：
- 专家提示词只用于补充内容策略、结构拆解、教学/业务/交互设计判断。
- 仍必须输出符合主生成链路要求的 XML <files>，并遵守 PPT/课件式固定视口布局。
- 如果专家提示词与系统页面生成规范冲突，以系统页面生成规范为准。`
}

export function resolveExpertCapabilityMatch(
  userMessage: string,
  experts: ExpertProfile[] = []
): ExpertCapabilityMatch {
  const text = userMessage.trim()

  let bestExpert: { expert: ExpertProfile; score: number } | null = null
  for (const expert of experts) {
    const score = scoreKeywords(text, [expert.name, ...expert.name.split(/\s+/), expert.prompt.slice(0, 120)])
    if (score > 0 && (!bestExpert || score > bestExpert.score)) {
      bestExpert = { expert, score }
    }
  }

  let bestCapability = BUILTIN_CAPABILITIES[BUILTIN_CAPABILITIES.length - 1]
  let bestScore = 0
  for (const capability of BUILTIN_CAPABILITIES) {
    const score = scoreKeywords(text, capability.keywords)
    if (score > bestScore) {
      bestCapability = capability
      bestScore = score
    }
  }

  const coursewareQuiz = BUILTIN_CAPABILITIES.find((item) => item.intentType === 'courseware-quiz')
  const coursewarePpt = BUILTIN_CAPABILITIES.find((item) => item.intentType === 'courseware-ppt')
  if (/课堂随堂测试|随堂测试|课堂测试|测验|小测|练习题|答题|quiz|test/i.test(text) && coursewareQuiz) {
    bestCapability = coursewareQuiz
    bestScore = Math.max(bestScore, 1)
  } else if (/PPT|ppt|课件|幻灯片|演讲|演示|教学|课程/i.test(text) && coursewarePpt) {
    bestCapability = coursewarePpt
    bestScore = Math.max(bestScore, 1)
  }

  if (bestExpert && bestExpert.score >= Math.max(2, bestScore)) {
    return {
      intentType: bestCapability?.intentType ?? 'general-prototype',
      displayName: bestExpert.expert.name,
      prompt: buildExpertGenerationPrompt(bestExpert.expert),
      matchedExpertId: bestExpert.expert.id,
      matchedExpertName: bestExpert.expert.name
    }
  }

  if (bestScore > 0 && bestCapability) {
    return {
      intentType: bestCapability.intentType,
      displayName: bestCapability.displayName,
      prompt: bestCapability.prompt
    }
  }

  return {
    intentType: 'general-prototype',
    displayName: '通用原型专家',
    prompt: `## 专家能力：通用原型创作
当前需求未命中特定专家类型。请按 ProtoPE 默认页面生成规范执行，优先保证结构清晰、交互可演示、内容适合 PPT/课件式固定视口布局。`
  }
}

export function buildExpertCapabilityPrompt(match?: ExpertCapabilityMatch | null): string {
  if (!match) return ''
  return `## INTENT / EXPERT CAPABILITY ROUTING
识别到的需求类型：${match.intentType}
调用的专家能力：${match.displayName}

${match.prompt}`
}
