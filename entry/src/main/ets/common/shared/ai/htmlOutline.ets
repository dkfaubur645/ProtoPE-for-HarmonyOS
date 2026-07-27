/** HTML 文件 outline 生成（用于 prompt 上下文压缩） */

export class HtmlOutline {
  path: string = '';
  title: string = '';
  sections: string[] = [];
  size: number = 0;
  features: string[] = [];
  modalIds: string[] = [];
}

function stripTags(text: string): string {
  return text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function uniqueSorted(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const key = items[i].toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(items[i]);
    if (out.length >= 8) {
      break;
    }
  }
  return out;
}

export function buildHtmlOutline(path: string, content: string): HtmlOutline {
  const outline = new HtmlOutline();
  outline.path = path;
  outline.size = content.length;

  const titleMatch = content.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch !== null && titleMatch[1] !== undefined) {
    outline.title = stripTags(titleMatch[1]).substring(0, 60);
  }

  const sections: string[] = [];
  const headingRegex = /<h[12][^>]*>([\s\S]*?)<\/h[12]>/gi;
  let headingMatch = headingRegex.exec(content);
  while (headingMatch !== null) {
    const text = stripTags(headingMatch[1]);
    if (text.length > 0 && text.length <= 60) {
      sections.push(text);
    }
    headingMatch = headingRegex.exec(content);
  }

  const ariaRegex = /<section[^>]*aria-label=["']([^"']+)["']/gi;
  let ariaMatch = ariaRegex.exec(content);
  while (ariaMatch !== null) {
    if (ariaMatch[1] !== undefined) {
      sections.push(`[section] ${ariaMatch[1]}`);
    }
    ariaMatch = ariaRegex.exec(content);
  }

  const features: string[] = [];
  if (/<script\b/i.test(content)) {
    features.push('inline-script');
  }
  if (/<style\b/i.test(content)) {
    features.push('inline-style');
  }
  if (/<form\b/i.test(content)) {
    features.push('form');
  }
  if (/<table\b/i.test(content)) {
    features.push('table');
  }
  if (/<dialog\b|class=["'][^"']*modal/i.test(content)) {
    features.push('modal');
  }

  const modalIds: string[] = [];
  const modalRegex =
    /<(?:div|aside|section|dialog|form)\b[^>]*?(?:role=["'](?:dialog|alertdialog)["']|data-modal\b|class=["'][^"']*\b(?:modal|dialog|drawer|popover)\b[^"']*["'])[^>]*>/gi;
  let modalMatch = modalRegex.exec(content);
  while (modalMatch !== null) {
    const idMatch = modalMatch[0].match(/\bid=["']([A-Za-z_][\w-]*)["']/i);
    if (idMatch !== null && idMatch[1] !== undefined && modalIds.indexOf(idMatch[1]) < 0) {
      modalIds.push(idMatch[1]);
    }
    if (modalIds.length >= 20) {
      break;
    }
    modalMatch = modalRegex.exec(content);
  }

  outline.sections = uniqueSorted(sections);
  outline.features = features;
  outline.modalIds = modalIds;
  return outline;
}

export function formatHtmlOutline(outline: HtmlOutline): string {
  const lines: string[] = [`### ${outline.path} (${outline.size} chars)`];
  if (outline.title.length > 0) {
    lines.push(`- title: ${outline.title}`);
  }
  if (outline.sections.length > 0) {
    lines.push(`- sections: ${outline.sections.join(' / ')}`);
  }
  if (outline.features.length > 0) {
    lines.push(`- features: ${outline.features.join(', ')}`);
  }
  if (outline.modalIds.length > 0) {
    lines.push(`- modals: ${outline.modalIds.map((id: string) => `#${id}`).join(', ')} (REUSE these ids)`);
  }
  return lines.join('\n');
}

export function isLikelyCurrentPagePath(filePath: string, currentPreviewPath: string): boolean {
  if (currentPreviewPath.length === 0) {
    return false;
  }
  const norm = (p: string): string => p.replace(/\\/g, '/').toLowerCase().replace(/^\/+/, '');
  const candidate = norm(filePath);
  const current = norm(currentPreviewPath);
  const currentBase = current.split('/').pop() ?? '';
  return current.endsWith(candidate) || candidate.endsWith(currentBase);
}
