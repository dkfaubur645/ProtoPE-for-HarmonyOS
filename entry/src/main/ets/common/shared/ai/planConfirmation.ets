import { PlanConfirmTaskItem } from '../../../model/ChatTypes';
import { extractRequestedPageCount } from '../generation/pageManifest';
import { isComplexGenerationRequest } from './complexRequest';
import { buildCoursewareGenerationRule, isCoursewareRequest } from './coursewareIntent';

const PLAN_TRIGGER_LENGTH: number = 220;
const PLAN_TRIGGER_LINE_COUNT: number = 6;

const PLAN_KEYWORDS: string[] = [
  '页面', '功能', '模块', '需求', '流程', '步骤', '规划', '系统', '后台',
  '设计稿', 'PPT', 'ppt', '课件', '幻灯片', '演讲', '演示', '上一页', '下一页',
  '首页', '目录', '缩略图', '翻页', '多个页面', '多页面', '完整应用', '全流程', '多个模块'
];

/** 复杂请求检测（对齐 spec §11.3 / Electron planConfirmation） */
export function shouldRequirePlanConfirmation(userMessage: string): boolean {
  const text = userMessage.trim();
  if (text.length === 0) {
    return false;
  }
  if (text.length >= PLAN_TRIGGER_LENGTH) {
    return true;
  }
  const lines = text.split('\n');
  let lineCount = 0;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().length > 0) {
      lineCount++;
    }
  }
  if (lineCount >= PLAN_TRIGGER_LINE_COUNT) {
    return true;
  }
  let keywordHits = 0;
  for (let i = 0; i < PLAN_KEYWORDS.length; i++) {
    if (text.indexOf(PLAN_KEYWORDS[i]) >= 0) {
      keywordHits++;
    }
  }
  if (keywordHits >= 2 && text.length >= 40) {
    return true;
  }
  if (keywordHits >= 3) {
    return true;
  }
  return false;
}

/** plan-only 第一轮指令 */
export function buildPlanOnlyInstruction(userMessage: string): string {
  const expectedPages = extractRequestedPageCount(userMessage);
  const waveCount = expectedPages >= 3 ? Math.ceil(expectedPages / 2) : 0;
  const planTaskRule = waveCount > 0 ?
    `用 \`<plan>\` 块列出 ${waveCount} 个页面波次任务（每波 1–2 页，label ≤ 30 字，files 列出本波 HTML 路径），波次须覆盖全部 ${expectedPages} 页，禁止只规划首页或部分页面` :
    '用 \`<plan>\` 块列出 2–8 个可执行任务（label ≤ 30 字，可含 files 属性），计划必须覆盖完整页面范围，不能只规划首页或部分页面';
  const orchestratorHint = waveCount > 0 ?
    '\n多页场景确认后将按「规划→设计样式→分批生成页面→审查→组装」编排执行，计划中的波次仅作用户确认用。' : '';
  return `${userMessage}

---
**[系统模式：仅梳理需求 + 计划，禁止生成代码]**

请只做两件事：
1. 用 \`<requirements>\` 块列出用户需求（最多 8 条，每条 ≤ 30 字），若用户需求有明显缺口，请把默认推荐方案写入需求而不是遗漏页面
2. ${planTaskRule}${orchestratorHint}

格式示例：
\`\`\`xml
<requirements>
  <item>需求一</item>
  <item>需求二</item>
</requirements>
<plan>
  <task id="1" files="index.html">任务一</task>
  <task id="2" files="styles.css">任务二</task>
</plan>
\`\`\`

要求：不要输出 \`<files>\` 或 HTML/CSS/JS 源码；末尾必须加 \`<!-- protope:mode=plan -->\``;
}

export class ParsedPlanRequirements {
  requirements: string[] = [];
  plan: PlanConfirmTaskItem[] = [];
  hasPlanMode: boolean = false;
}

export function detectPlanMode(text: string): boolean {
  if (text.indexOf('<!-- protope:mode=plan -->') >= 0 ||
    text.indexOf('<!-- protope:mode=plan-->') >= 0) {
    return true;
  }
  return extractBlock(text, 'requirements').length > 0 && extractBlock(text, 'plan').length > 0;
}

export function parsePlanContent(text: string): ParsedPlanRequirements {
  const result = new ParsedPlanRequirements();
  result.hasPlanMode = detectPlanMode(text);
  const reqBlock = extractBlock(text, 'requirements');
  result.requirements = extractTaggedItems(reqBlock, 'item');
  const planBlock = extractBlock(text, 'plan');
  result.plan = parsePlanTasks(planBlock);
  return result;
}

/** 第二轮生成指令 */
export function buildFollowUpGenerationInstruction(
  originalUserMessage: string,
  requirements: string[],
  plan: PlanConfirmTaskItem[]
): string {
  let reqLines = '';
  for (let i = 0; i < requirements.length; i++) {
    reqLines += `${i + 1}. ${requirements[i]}\n`;
  }
  if (reqLines.length === 0) {
    reqLines = '（无）\n';
  }
  let planLines = '';
  for (let i = 0; i < plan.length; i++) {
    const files = plan[i].files.length > 0 ? ` (files: ${plan[i].files.join(', ')})` : '';
    planLines += `${i + 1}. ${plan[i].label}${files}\n`;
  }
  if (planLines.length === 0) {
    planLines = '（无）\n';
  }
  const multiHtmlRule = buildFollowUpMultiHtmlRule(originalUserMessage);
  return `${originalUserMessage}

---
**[系统模式：执行已确认的计划，生成代码]**

## 已确认的需求
${reqLines}
## 已确认的执行计划
${planLines}${multiHtmlRule}

请一次性输出覆盖已确认需求与执行计划的完整 XML \`<files>\` 块，不能只实现部分页面或只给首页。生成/修改页面时必须包含有实际设计内容的 styles.css 与有实际交互逻辑的 script.js；styles.css 根据需求生成主题风格、布局、按钮、卡片、表单、导航状态；script.js 绑定页面所有操作项；HTML 只写结构并外链 styles.css/script.js，禁止内联 CSS/JS，禁止空 CSS/空 JS。末尾加 \`<!-- protope:mode=generate -->\``;
}

function buildFollowUpMultiHtmlRule(originalUserMessage: string): string {
  if (isCoursewareRequest(originalUserMessage)) {
    return buildCoursewareGenerationRule();
  }
  if (!isComplexGenerationRequest(originalUserMessage)) {
    return '';
  }
  return `
## 复杂需求多 HTML 强制规则
- 该请求不是课件/PPT，必须拆成多个独立 HTML 文件。
- index.html 只做首页/入口；登录、列表、详情、个人中心、后台模块等主要屏幕分别创建独立 .html。
- 禁止只输出单个 index.html 承载所有模块；禁止用 display:none/JS 状态切换代替独立页面。
- 至少输出 3 个 HTML 页面（除非用户明确只要 1–2 个页面），并用真实相对链接 href="xxx.html" 互链。
- 必须同时输出共享 styles.css 与 script.js，所有页面复用共享样式与交互，禁止在 HTML 中内联 CSS/JS。
`;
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

function extractTaggedItems(block: string, tagName: string): string[] {
  const items: string[] = [];
  const openPrefix = `<${tagName}`;
  const closeTag = `</${tagName}>`;
  let cursor = 0;
  while (cursor < block.length) {
    const start = block.indexOf(openPrefix, cursor);
    if (start < 0) {
      break;
    }
    const contentStart = block.indexOf('>', start);
    if (contentStart < 0) {
      break;
    }
    const end = block.indexOf(closeTag, contentStart);
    if (end < 0) {
      break;
    }
    const label = block.substring(contentStart + 1, end).trim().replace(/\s+/g, ' ');
    if (label.length > 0) {
      items.push(label);
    }
    cursor = end + closeTag.length;
  }
  return items;
}

function parsePlanTasks(planBlock: string): PlanConfirmTaskItem[] {
  const tasks: PlanConfirmTaskItem[] = [];
  const openPrefix = '<task';
  const closeTag = '</task>';
  let cursor = 0;
  while (cursor < planBlock.length) {
    const start = planBlock.indexOf(openPrefix, cursor);
    if (start < 0) {
      break;
    }
    const tagEnd = planBlock.indexOf('>', start);
    if (tagEnd < 0) {
      break;
    }
    const end = planBlock.indexOf(closeTag, tagEnd);
    if (end < 0) {
      break;
    }
    const attrs = planBlock.substring(start, tagEnd);
    const label = planBlock.substring(tagEnd + 1, end).trim().replace(/\s+/g, ' ');
    if (label.length > 0) {
      const task = new PlanConfirmTaskItem();
      task.label = label;
      task.id = extractAttr(attrs, 'id');
      const filesRaw = extractAttr(attrs, 'files');
      if (filesRaw.length > 0) {
        const parts = filesRaw.split(',');
        for (let i = 0; i < parts.length; i++) {
          const file = parts[i].trim();
          if (file.length > 0) {
            task.files.push(file);
          }
        }
      }
      tasks.push(task);
    }
    cursor = end + closeTag.length;
  }
  return tasks;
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
