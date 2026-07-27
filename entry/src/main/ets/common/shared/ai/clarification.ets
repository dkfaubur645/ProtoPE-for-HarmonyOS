import { ClarifyOptionItem, ClarifyQuestionItem } from '../../../model/ChatTypes';

export class ParsedClarificationResult {
  questions: ClarifyQuestionItem[] = [];
  hasClarificationMode: boolean = false;
}

const AMBIGUOUS_TRIGGER_KEYWORDS: string[] = [
  '做一个', '生成一个', '创建一个', '帮我做', '帮我生成', '搭建一个', '原型', '页面', '系统', '平台', '应用', '网站'
];

const SPECIFIC_DETAIL_KEYWORDS: string[] = [
  '包含', '包括', '页面', '模块', '流程', '风格', '颜色', '行业', '用户', '角色', '数据', '功能', '登录', '列表', '详情', '管理', '首页', '目录'
];

export function shouldRequireClarification(userMessage: string): boolean {
  const text = userMessage.trim();
  if (text.length === 0 || text.length >= 80) {
    return false;
  }
  let triggerHits = 0;
  for (let i = 0; i < AMBIGUOUS_TRIGGER_KEYWORDS.length; i++) {
    if (text.indexOf(AMBIGUOUS_TRIGGER_KEYWORDS[i]) >= 0) {
      triggerHits++;
    }
  }
  if (triggerHits === 0) {
    return false;
  }
  let detailHits = 0;
  for (let i = 0; i < SPECIFIC_DETAIL_KEYWORDS.length; i++) {
    if (text.indexOf(SPECIFIC_DETAIL_KEYWORDS[i]) >= 0) {
      detailHits++;
    }
  }
  return detailHits <= 1;
}

export function buildClarificationOnlyInstruction(userMessage: string): string {
  return `${userMessage}

---
**[系统模式：需求不明确，先输出可选择的澄清问题，禁止生成代码]**

请判断用户要生成原型，但需求信息不足。不要直接输出 <files>。
请输出 2–5 个关键澄清问题，每个问题给 2–4 个可选方案，并标记一个推荐方案。最后一个选项必须是“自定义”。
问题要覆盖：页面范围、视觉风格、核心流程/内容、目标用户或行业（按需选择）。

格式必须严格如下：
<clarifications>
  <question id="scope" title="页面范围">
    <option id="mvp" recommended="true">先生成核心 MVP：入口、列表、详情/结果页</option>
    <option id="full">一次生成完整多页面原型</option>
    <option id="custom" custom="true">自定义</option>
  </question>
</clarifications>

要求：
- 每个 question 必须有 id 和 title
- 每个 option 必须有 id，推荐项 recommended="true"
- 自定义项 custom="true" 且文案为“自定义”
- 不要输出 <plan> 或 <files>
- 末尾必须加 <!-- protope:mode=clarify -->`;
}

export function detectClarificationMode(text: string): boolean {
  return text.indexOf('<!-- protope:mode=clarify -->') >= 0 ||
    text.indexOf('<!-- protope:mode=clarify-->') >= 0 ||
    extractBlock(text, 'clarifications').length > 0;
}

export function parseClarificationContent(text: string): ParsedClarificationResult {
  const result = new ParsedClarificationResult();
  result.hasClarificationMode = detectClarificationMode(text);
  const block = extractBlock(text, 'clarifications');
  if (block.length === 0) {
    return result;
  }
  const openPrefix = '<question';
  const closeTag = '</question>';
  let cursor = 0;
  while (cursor < block.length) {
    const start = block.indexOf(openPrefix, cursor);
    if (start < 0) {
      break;
    }
    const tagEnd = block.indexOf('>', start);
    if (tagEnd < 0) {
      break;
    }
    const end = block.indexOf(closeTag, tagEnd);
    if (end < 0) {
      break;
    }
    const attrs = block.substring(start, tagEnd);
    const body = block.substring(tagEnd + 1, end);
    const question = new ClarifyQuestionItem();
    question.id = extractAttr(attrs, 'id');
    question.title = extractAttr(attrs, 'title');
    question.options = parseOptions(body);
    if (question.id.length === 0) {
      question.id = `q${result.questions.length + 1}`;
    }
    if (question.title.length === 0) {
      question.title = `问题 ${result.questions.length + 1}`;
    }
    ensureCustomOption(question);
    if (question.options.length >= 2) {
      result.questions.push(question);
    }
    cursor = end + closeTag.length;
  }
  return result;
}

export function buildClarifiedGenerationInstruction(
  originalUserMessage: string,
  questions: ClarifyQuestionItem[],
  answers: string[]
): string {
  let answerLines = '';
  for (let i = 0; i < questions.length; i++) {
    const answer = i < answers.length ? answers[i] : '';
    answerLines += `${i + 1}. ${questions[i].title}：${answer.length > 0 ? answer : '采用推荐方案'}\n`;
  }
  if (answerLines.length === 0) {
    answerLines = '（无补充）\n';
  }
  return `${originalUserMessage}

---
**[系统模式：已完成需求澄清，必须一次性完整生成]**

## 用户确认的补充需求
${answerLines}

请基于“原始需求 + 用户确认的补充需求”一次性输出完整原型，不要只实现部分页面，不要再次追问。
必须覆盖所有已确认页面/流程；如果是多页面/复杂需求，必须输出完整的 index.html、所有相关 .html 页面、styles.css、script.js。
输出 XML <files> 块，所有文件给完整源码（非 diff、非片段），HTML 外链共享 styles.css/script.js，禁止内联 CSS/JS，禁止空 CSS/JS。末尾加 <!-- protope:mode=generate -->`;
}

function parseOptions(block: string): ClarifyOptionItem[] {
  const options: ClarifyOptionItem[] = [];
  const openPrefix = '<option';
  const closeTag = '</option>';
  let cursor = 0;
  while (cursor < block.length) {
    const start = block.indexOf(openPrefix, cursor);
    if (start < 0) {
      break;
    }
    const tagEnd = block.indexOf('>', start);
    if (tagEnd < 0) {
      break;
    }
    const end = block.indexOf(closeTag, tagEnd);
    if (end < 0) {
      break;
    }
    const attrs = block.substring(start, tagEnd);
    const label = block.substring(tagEnd + 1, end).trim().replace(/\s+/g, ' ');
    if (label.length > 0) {
      const option = new ClarifyOptionItem();
      option.id = extractAttr(attrs, 'id');
      option.label = label;
      option.recommended = extractAttr(attrs, 'recommended') === 'true';
      option.custom = extractAttr(attrs, 'custom') === 'true';
      if (option.id.length === 0) {
        option.id = `opt${options.length + 1}`;
      }
      options.push(option);
    }
    cursor = end + closeTag.length;
  }
  return options;
}

function ensureCustomOption(question: ClarifyQuestionItem): void {
  let hasCustom = false;
  let hasRecommended = false;
  for (let i = 0; i < question.options.length; i++) {
    if (question.options[i].custom) {
      hasCustom = true;
    }
    if (question.options[i].recommended) {
      hasRecommended = true;
    }
  }
  if (!hasRecommended && question.options.length > 0) {
    question.options[0].recommended = true;
  }
  if (!hasCustom) {
    const custom = new ClarifyOptionItem();
    custom.id = 'custom';
    custom.label = '自定义';
    custom.custom = true;
    question.options.push(custom);
  }
}

function extractBlock(text: string, tagName: string): string {
  const openTag = `<${tagName}`;
  const closeTag = `</${tagName}>`;
  const start = text.indexOf(openTag);
  if (start < 0) {
    return '';
  }
  const contentStart = text.indexOf('>', start);
  if (contentStart < 0) {
    return '';
  }
  const end = text.indexOf(closeTag, contentStart);
  if (end < 0) {
    return '';
  }
  return text.substring(contentStart + 1, end);
}

function extractAttr(attrs: string, name: string): string {
  const pattern1 = `${name}="`;
  const pattern2 = `${name}='`;
  let idx = attrs.indexOf(pattern1);
  let quote = '"';
  if (idx < 0) {
    idx = attrs.indexOf(pattern2);
    quote = '\'';
  }
  if (idx < 0) {
    return '';
  }
  const valueStart = idx + name.length + 2;
  const valueEnd = attrs.indexOf(quote, valueStart);
  if (valueEnd < 0) {
    return '';
  }
  return attrs.substring(valueStart, valueEnd);
}
