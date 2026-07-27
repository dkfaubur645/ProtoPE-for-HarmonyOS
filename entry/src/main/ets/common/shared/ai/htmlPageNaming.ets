/** HTML 文件树显示名提取（对齐 protope-electron htmlPageNaming.ts） */

export function formatNumberedDisplayName(order: number, title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    return `${order}-`;
  }
  if (/^\d+-/.test(trimmed)) {
    return trimmed;
  }
  return `${order}-${trimmed}`;
}

export function extractTitleFromHtml(content: string): string | null {
  const match = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (match === null || match[1] === undefined) {
    return null;
  }
  const title = match[1].replace(/\s+/g, ' ').trim();
  return title.length > 0 ? title : null;
}

export function hasChineseText(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

export function extractHtmlDisplayName(filePath: string, content?: string): string {
  const fileName = filePath.split(/[/\\]/).pop() ?? filePath;
  const stem = fileName.replace(/\.html$/i, '');

  if (content !== undefined && content.length > 0) {
    const title = extractTitleFromHtml(content);
    if (title !== null) {
      return title;
    }
  }
  if (hasChineseText(stem)) {
    return stem;
  }
  return fileName;
}

/** 文件树节点显示名：HTML 用 title/中文 stem；css/js 隐藏后缀 */
export function formatFileTreeDisplayName(
  fileName: string,
  kind: string,
  displayOverride?: string,
  manifestOrder?: number
): string {
  if (manifestOrder !== undefined && manifestOrder > 0) {
    const base = displayOverride !== undefined && displayOverride.length > 0 ?
      displayOverride : fileName.replace(/\.html$/i, '');
    return formatNumberedDisplayName(manifestOrder, base);
  }
  if (displayOverride !== undefined && displayOverride.length > 0) {
    return displayOverride;
  }
  const lower = fileName.toLowerCase();
  if (kind === 'html' && lower.endsWith('.html')) {
    const stem = fileName.replace(/\.html$/i, '');
    return stem;
  }
  if (kind === 'css' && lower.endsWith('.css')) {
    return fileName.replace(/\.css$/i, '');
  }
  if (kind === 'js' && lower.endsWith('.js')) {
    return fileName.replace(/\.js$/i, '');
  }
  return fileName;
}

export function buildDisplayNameFromContent(filePath: string, content: string): string | null {
  const label = extractHtmlDisplayName(filePath, content);
  const basename = filePath.split(/[/\\]/).pop() ?? filePath;
  if (label === basename) {
    return null;
  }
  return label;
}

export class HtmlDisplayNameEntry {
  path: string = '';
  content: string = '';

  constructor(path: string, content: string) {
    this.path = path;
    this.content = content;
  }
}

export function buildDisplayNamesFromContents(entries: HtmlDisplayNameEntry[]): Record<string, string> {
  const map: Record<string, string> = {};
  for (let i = 0; i < entries.length; i++) {
    const label = buildDisplayNameFromContent(entries[i].path, entries[i].content);
    if (label !== null) {
      map[entries[i].path] = label;
    }
  }
  return map;
}
