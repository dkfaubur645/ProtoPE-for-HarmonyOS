import { parseGeneratedFilesWithMeta, extractMessageText } from './codeParser'
import { parseXmlFiles } from './xmlParser'

export type ProtopeResponseMode = 'answer' | 'generate' | 'unknown'

const MODE_ANSWER = /<!--\s*protope:mode=answer\s*-->/i
const MODE_GENERATE = /<!--\s*protope:mode=generate\s*-->/i

/** 明确的"生成/修改"动词。名词（按钮/样式/页面）不计入，避免误判。 */
const GENERATE_VERB =
  /(生成|创建|制作|新建|做一个|做个|帮我做|帮我写|搭建|编写|实现|修改|改成|改为|调整|优化|删除|去掉|移除|添加|加上|加一个|追加|更新|替换|重构|改版|拆分|合并|build|create|generate|implement|make|add|remove|delete|update|refactor|fix\s+the|change|modify|design\s+(a|the))/i

/** 明确的"问句/讨论"信号 */
const QUESTION_HINT =
  /(为什么|怎么|如何|是否|能否|可以吗|区别|对比|区分|解释|说明|建议|推荐|意见|看法|想法|应该|应当|哪个|哪种|哪些|多少|多长|多大|什么|how|why|what|which|should|could|please\s+explain)/i

/** 明确的"不要动项目"信号 */
const DONT_TOUCH_HINT =
  /(不要(改|动|生成|修改)|先别(改|动|生成)|暂时不要|只是(问|问问|想问|讨论|了解)|纯讨论|don.?t\s+(change|modify|edit|generate)|just\s+(asking|wondering|curious))/i

export function stripProtopeModeMarkers(text: string): string {
  return text.replace(/<!--\s*protope:mode=(answer|generate)\s*-->/gi, '').trim()
}

export function detectProtopeResponseMode(text: string): ProtopeResponseMode {
  if (MODE_ANSWER.test(text)) return 'answer'
  if (MODE_GENERATE.test(text)) return 'generate'
  if (parseXmlFiles(text).files.length > 0) return 'generate'
  return 'unknown'
}

/**
 * 判断回复是否应该被视为「纯回答」。
 *
 * 决策顺序（优先级从高到低）：
 * 1) 回复里有明确 mode 标记 → 听 mode 标记
 * 2) 回复里有可解析的 <files> → generate
 * 3) 用户明确说"不要改" → answer
 * 4) 用户是问句（结尾 ? / 含问句关键词）且没有明确的"修改动词" → answer
 * 5) 用户消息很短且没有动词 → answer（避免一句"你好"就被改项目）
 * 6) 用户有明确的"修改动词" → generate
 * 7) 兜底：回复较长（说明型） → answer，否则 → generate
 */
export function shouldTreatAsAnswerOnly(text: string, userMessage: string): boolean {
  const mode = detectProtopeResponseMode(text)
  if (mode === 'answer') return true
  if (mode === 'generate') return false

  const { files } = parseGeneratedFilesWithMeta(text)
  if (files.length > 0) return false

  const prompt = userMessage.trim()
  const message = stripProtopeModeMarkers(extractMessageText(text))

  if (!prompt) return true

  if (DONT_TOUCH_HINT.test(prompt)) return true

  const endsWithQuestion = /[?？]\s*$/.test(prompt)
  const hasQuestionWord = QUESTION_HINT.test(prompt)
  const hasGenerateVerb = GENERATE_VERB.test(prompt)

  if ((endsWithQuestion || hasQuestionWord) && !hasGenerateVerb) {
    return true
  }

  const promptLength = [...prompt].length
  if (promptLength <= 6 && !hasGenerateVerb) {
    return true
  }

  if (hasGenerateVerb) {
    return false
  }

  return message.length >= 30
}

export function buildAnswerSummary(text: string): string {
  const message = stripProtopeModeMarkers(extractMessageText(text))
  return message || '已回复。'
}
