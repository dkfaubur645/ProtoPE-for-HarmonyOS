import {
  buildCanonicalFilesInstruction,
  CanonicalProjectFiles,
  ProjectFileEntry,
  resolveCanonicalProjectFiles
} from './projectFiles';
import { buildHtmlOutline, formatHtmlOutline, HtmlOutline, isLikelyCurrentPagePath } from './htmlOutline';

const TOTAL_CONTENT_BUDGET: number = 48000;
const FILE_CONTENT_HARD_LIMIT: number = 16000;

class SelectedProjectFiles {
  fullFiles: ProjectFileEntry[] = [];
  outlines: HtmlOutline[] = [];
  omitted: string[] = [];
  totalBytes: number = 0;
}

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/^\/+/, '');
}

function selectProjectFilesForPrompt(
  projectFiles: ProjectFileEntry[],
  currentPreviewPath: string,
  canonical: CanonicalProjectFiles | null,
  budget: number = TOTAL_CONTENT_BUDGET
): SelectedProjectFiles {
  const result = new SelectedProjectFiles();
  const seen = new Set<string>();
  const canonicalHtml = canonical !== null && canonical.html.length > 0 ? normalizePath(canonical.html) : '';
  const canonicalCss = canonical !== null && canonical.css.length > 0 ? normalizePath(canonical.css) : '';
  const canonicalJs = canonical !== null && canonical.js.length > 0 ? normalizePath(canonical.js) : '';

  const tryAddFull = (file: ProjectFileEntry): boolean => {
    const path = normalizePath(file.path);
    if (seen.has(path)) {
      return false;
    }
    const sliceLen = Math.min(file.content.length, FILE_CONTENT_HARD_LIMIT);
    if (result.totalBytes + sliceLen > budget) {
      result.omitted.push(path);
      return false;
    }
    seen.add(path);
    result.fullFiles.push(new ProjectFileEntry(path, file.content.substring(0, FILE_CONTENT_HARD_LIMIT)));
    result.totalBytes += sliceLen;
    return true;
  };

  for (let i = 0; i < projectFiles.length; i++) {
    const file = projectFiles[i];
    const path = normalizePath(file.path);
    if (isLikelyCurrentPagePath(path, currentPreviewPath)) {
      tryAddFull(file);
    }
  }
  if (canonicalCss.length > 0) {
    for (let i = 0; i < projectFiles.length; i++) {
      if (normalizePath(projectFiles[i].path) === canonicalCss) {
        tryAddFull(projectFiles[i]);
        break;
      }
    }
  }
  if (canonicalJs.length > 0) {
    for (let i = 0; i < projectFiles.length; i++) {
      if (normalizePath(projectFiles[i].path) === canonicalJs) {
        tryAddFull(projectFiles[i]);
        break;
      }
    }
  }
  if (canonicalHtml.length > 0 && !isLikelyCurrentPagePath(canonicalHtml, currentPreviewPath)) {
    for (let i = 0; i < projectFiles.length; i++) {
      if (normalizePath(projectFiles[i].path) === canonicalHtml) {
        tryAddFull(projectFiles[i]);
        break;
      }
    }
  }

  for (let i = 0; i < projectFiles.length; i++) {
    const file = projectFiles[i];
    const path = normalizePath(file.path);
    if (seen.has(path)) {
      continue;
    }
    if (/\.html$/i.test(path)) {
      result.outlines.push(buildHtmlOutline(path, file.content));
      seen.add(path);
    } else if (!result.omitted.includes(path)) {
      result.omitted.push(path);
    }
  }

  return result;
}

/** 项目文件上下文（完整内容 + 大纲），对齐 protope-electron buildFileContextPrompt */
export function buildFileContextPrompt(
  projectFiles: ProjectFileEntry[],
  currentPreviewPath: string
): string {
  if (projectFiles.length === 0) {
    return '';
  }
  const sections: string[] = [];
  const canonical = resolveCanonicalProjectFiles(projectFiles);
  if (canonical !== null) {
    sections.push(buildCanonicalFilesInstruction(canonical));
  }
  const selected = selectProjectFilesForPrompt(projectFiles, currentPreviewPath, canonical);
  if (selected.fullFiles.length > 0) {
    sections.push('## 当前项目文件（完整源码 — 生成代码时合并修改）');
    for (let i = 0; i < selected.fullFiles.length; i++) {
      const file = selected.fullFiles[i];
      const ext = file.path.split('.').pop() ?? 'txt';
      const lang = ext === 'js' ? 'javascript' : ext;
      sections.push(`### ${file.path}\n\`\`\`${lang}\n${file.content}\n\`\`\``);
    }
  }
  if (selected.outlines.length > 0) {
    const outlineLines: string[] = [
      '## 项目中其他 HTML 页面（仅大纲 — 这些文件已存在，不要重建）'
    ];
    for (let i = 0; i < selected.outlines.length; i++) {
      outlineLines.push(formatHtmlOutline(selected.outlines[i]));
    }
    outlineLines.push('> 用户要求修改这些页面时，在 <files> 中输出完整更新内容。');
    sections.push(outlineLines.join('\n'));
  }
  if (selected.omitted.length > 0) {
    sections.push(`## 其他项目文件（${selected.omitted.length} 个，因预算未包含）\n${selected.omitted.map((p: string) => `- ${p}`).join('\n')}`);
  }
  return sections.join('\n\n');
}
