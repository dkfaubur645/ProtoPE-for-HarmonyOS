import { buildCoursewareGenerationRule, isCoursewareRequest } from '../ai/coursewareIntent';
import { PageManifest, PageManifestEntry } from './pageManifest';

const AGENT_SHARED_RULES: string = `仅输出 HTML/CSS/JS 原生代码；禁止 React/Vue；禁止内联 <style>/<script> 业务代码；共享资源使用根目录 styles.css 与 script.js；file 内容禁止 Markdown 围栏。`;

export function buildPlannerPrompt(userMessage: string, expectedPageCount: number): string {
  const countHint = expectedPageCount > 0 ?
    `用户明确要求 ${expectedPageCount} 个页面，manifest 必须恰好包含 ${expectedPageCount} 个 <page> 条目。` :
    '根据需求推断完整页面清单，覆盖全部屏幕/幻灯片，禁止只规划首页。';
  const courseware = isCoursewareRequest(userMessage) ?
    '\n课件/PPT：必须含 index.html、outline.html 或 toc.html，其余为 slide-02.html 等内容页。' : '';
  return `${userMessage}

---
**[系统模式：规划 Agent — 仅输出页面清单，禁止生成代码文件]**

${countHint}${courseware}

输出 <page_manifest> XML，每项一页：
<page_manifest>
  <page order="1" path="index.html" title="封面" summary="首页说明" />
  <page order="2" path="outline.html" title="目录" summary="目录页" />
</page_manifest>

要求：order 从 1 递增；path 为相对项目根；title 为中文展示名；末尾加 <!-- protope:mode=plan-manifest -->`;
}

export function buildDesignerPrompt(userMessage: string, manifest: PageManifest): string {
  const manifestText = formatManifestForPrompt(manifest);
  const courseware = isCoursewareRequest(userMessage) ? `\n${buildCoursewareGenerationRule()}` : '';
  return `${userMessage}

---
**[系统模式：设计 Agent — 仅输出 styles.css]**

页面清单：
${manifestText}
${courseware}

${AGENT_SHARED_RULES}

输出：
<files>
  <file path="styles.css">完整全局样式（CSS 变量、排版、组件类，覆盖清单中全部页面将使用的 class）</file>
</files>
末尾 <!-- protope:mode=generate -->`;
}

export function buildBuilderPrompt(
  userMessage: string,
  manifest: PageManifest,
  batch: PageManifestEntry[],
  sharedCssSummary: string,
  existingPaths: string[]
): string {
  const batchLines: string[] = [];
  for (let i = 0; i < batch.length; i++) {
    const p = batch[i];
    batchLines.push(`- order ${p.order}: ${p.relativePath}（${p.title}）`);
  }
  const batchText = batchLines.join('\n');
  const existing = existingPaths.length > 0 ? existingPaths.join('、') : '无';
  const courseware = isCoursewareRequest(userMessage) ? `\n${buildCoursewareGenerationRule()}` : '';
  return `${userMessage}

---
**[系统模式：页面生成 Agent — 仅生成本批 HTML]**

本批页面：
${batchText}

已生成页面：${existing}
全局 styles.css 摘要（类名/变量，须复用）：${sharedCssSummary}
${courseware}

${AGENT_SHARED_RULES}
每个 HTML 必须 <link rel="stylesheet" href="styles.css"> 与 <script src="script.js"></script>（子目录用 ../）
页脚导航用真实 href 链接其他 .html

输出：
<files>
  <file path="...">本批每个 HTML 完整内容</file>
</files>
末尾 <!-- protope:mode=generate -->`;
}

export function buildScriptBuilderPrompt(userMessage: string, manifest: PageManifest, htmlPaths: string[]): string {
  return `${userMessage}

---
**[系统模式：组装 Agent — 输出 script.js]**

页面：${htmlPaths.join('、')}
清单：${formatManifestForPrompt(manifest)}

${AGENT_SHARED_RULES}
实现翻页、导航、Tab、表单等交互；幂等 DOMContentLoaded；禁止无限闪烁动画。

<files>
  <file path="script.js">完整脚本</file>
</files>
末尾 <!-- protope:mode=generate -->`;
}

export function buildDesignerCssPatchPrompt(
  userMessage: string,
  missingByPage: string[],
  currentCss: string
): string {
  return `${userMessage}

---
**[系统模式：审查 Agent — 补全 styles.css]**

以下页面 class 在 styles.css 中覆盖不足：
${missingByPage.join('\n')}

当前 styles.css（禁止删除已有规则，仅追加）：
${currentCss.substring(0, 12000)}

<files>
  <file path="styles.css">补全后的完整 styles.css</file>
</files>
末尾 <!-- protope:mode=generate -->`;
}

export function buildContinuationBuilderPrompt(
  userMessage: string,
  manifest: PageManifest,
  missingPaths: string[],
  sharedCssSummary: string
): string {
  const entries: PageManifestEntry[] = [];
  for (let i = 0; i < manifest.pages.length; i++) {
    if (missingPaths.indexOf(manifest.pages[i].relativePath) >= 0) {
      entries.push(manifest.pages[i]);
    }
  }
  return buildBuilderPrompt(userMessage, manifest, entries, sharedCssSummary, []);
}

/** 单次流式输出截断后的续写提示（非编排管线） */
export function buildStreamContinuationPrompt(
  userMessage: string,
  existingPaths: string[],
  expectedPageCount: number
): string {
  return `${userMessage}

---
**[系统模式：续写截断输出 — 仅补全缺失 HTML 页面]**

上一次生成因输出长度截断。已生成页面：${existingPaths.join('、')}
目标共 ${expectedPageCount} 个 HTML 页面，请仅输出尚未生成的页面。

${AGENT_SHARED_RULES}
每个 HTML 须外链 styles.css 与 script.js；与已生成页面风格一致。

<files>
  <file path="...">缺失页面完整 HTML</file>
</files>
末尾 <!-- protope:mode=generate -->`;
}

function formatManifestForPrompt(manifest: PageManifest): string {
  const lines: string[] = [];
  for (let i = 0; i < manifest.pages.length; i++) {
    const p = manifest.pages[i];
    lines.push(`${p.order}. ${p.relativePath} — ${p.title}`);
  }
  return lines.join('\n');
}

export function summarizeCssForBuilder(css: string): string {
  const trimmed = css.trim();
  if (trimmed.length === 0) {
    return '（尚无样式）';
  }
  const vars: string[] = [];
  const varPattern = /--[\w-]+/g;
  let m: RegExpExecArray | null = varPattern.exec(trimmed);
  while (m !== null && vars.length < 12) {
    if (vars.indexOf(m[0]) < 0) {
      vars.push(m[0]);
    }
    m = varPattern.exec(trimmed);
  }
  const classes: string[] = [];
  const classPattern = /\.([a-zA-Z][\w-]*)/g;
  m = classPattern.exec(trimmed);
  while (m !== null && classes.length < 24) {
    if (classes.indexOf(m[1]) < 0) {
      classes.push(m[1]);
    }
    m = classPattern.exec(trimmed);
  }
  const parts: string[] = [];
  if (vars.length > 0) {
    parts.push(`变量: ${vars.join(', ')}`);
  }
  if (classes.length > 0) {
    parts.push(`类: ${classes.join(', ')}`);
  }
  return parts.length > 0 ? parts.join('；') : trimmed.substring(0, 400);
}
