import { PROTOPE_INTERNAL_DIR } from '../constants';
import { normalizeRelativePath } from '../fileRules';
import { extractHtmlDisplayName } from '../ai/htmlPageNaming';
import { ParsedFileEntry } from '../../../model/ChatTypes';
import { FileService } from '../../../service/FileService';

export const PAGES_MANIFEST_FILENAME: string = 'pages-manifest.json';

export class PageManifestEntry {
  order: number = 0;
  relativePath: string = '';
  title: string = '';

  constructor(order: number, relativePath: string, title: string) {
    this.order = order;
    this.relativePath = relativePath;
    this.title = title;
  }
}

export class PageManifest {
  pages: PageManifestEntry[] = [];
  expectedPageCount: number = 0;
}

class PageManifestRecord {
  expectedPageCount: number = 0;
  pages: PageManifestEntryRecord[] = [];
}

class PageManifestEntryRecord {
  order: number = 0;
  relativePath: string = '';
  title: string = '';
}

export function getPagesManifestPath(projectRoot: string): string {
  return FileService.joinPath(projectRoot, PROTOPE_INTERNAL_DIR, PAGES_MANIFEST_FILENAME);
}

/** 从用户文案解析期望 HTML 页数（阿拉伯数字 / 中文数字） */
export function extractRequestedPageCount(userMessage: string): number {
  const text = userMessage.trim();
  if (text.length === 0) {
    return 0;
  }
  const arabic = /\b(\d{1,2})\s*(?:个|张|页|套)?\s*(?:页面|页|弹窗|模块|幻灯片|课件|章节|slides?|tabs?|pages?|sections?)\b/i
    .exec(text);
  if (arabic !== null && arabic[1] !== undefined) {
    const n = parseInt(arabic[1], 10);
    if (n > 0 && n <= 50) {
      return n;
    }
  }
  const chineseMap: Record<string, number> = {
    '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10, '十五': 15, '二十': 20
  };
  const chinese = /([一二两三四五六七八九十]{1,3})\s*[个张页套]?\s*(页面|页|弹窗|模块|幻灯片|课件|章节)/.exec(text);
  if (chinese !== null && chinese[1] !== undefined) {
    const mapped = chineseMap[chinese[1]];
    if (mapped !== undefined && mapped > 0) {
      return mapped;
    }
  }
  return 0;
}

export function findManifestEntry(manifest: PageManifest, relativePath: string): PageManifestEntry | null {
  const normalized = normalizeRelativePath(relativePath).toLowerCase();
  for (let i = 0; i < manifest.pages.length; i++) {
    if (normalizeRelativePath(manifest.pages[i].relativePath).toLowerCase() === normalized) {
      return manifest.pages[i];
    }
  }
  return null;
}

export function getManifestOrder(manifest: PageManifest, relativePath: string): number {
  const entry = findManifestEntry(manifest, relativePath);
  if (entry !== null) {
    return entry.order;
  }
  return 9999;
}

export async function loadPageManifest(projectRoot: string): Promise<PageManifest> {
  const result = new PageManifest();
  const path = getPagesManifestPath(projectRoot);
  const exists = await FileService.exists(path);
  if (!exists) {
    return result;
  }
  try {
    const raw = await FileService.readText(path);
    const obj = JSON.parse(raw) as Record<string, Object>;
    if (typeof obj['expectedPageCount'] === 'number') {
      result.expectedPageCount = obj['expectedPageCount'] as number;
    }
    const pages = obj['pages'];
    if (Array.isArray(pages)) {
      for (let i = 0; i < pages.length; i++) {
        const item = pages[i] as Record<string, Object>;
        const entry = new PageManifestEntry(0, '', '');
        if (typeof item['order'] === 'number') {
          entry.order = item['order'] as number;
        }
        if (typeof item['relativePath'] === 'string') {
          entry.relativePath = item['relativePath'] as string;
        }
        if (typeof item['title'] === 'string') {
          entry.title = item['title'] as string;
        }
        if (entry.relativePath.length > 0) {
          result.pages.push(entry);
        }
      }
    }
  } catch (_error) {
    return new PageManifest();
  }
  return result;
}

export async function savePageManifest(projectRoot: string, manifest: PageManifest): Promise<void> {
  const internalDir = FileService.joinPath(projectRoot, PROTOPE_INTERNAL_DIR);
  await FileService.mkdir(internalDir, true);
  const record = new PageManifestRecord();
  record.expectedPageCount = manifest.expectedPageCount;
  for (let i = 0; i < manifest.pages.length; i++) {
    const src = manifest.pages[i];
    const item = new PageManifestEntryRecord();
    item.order = src.order;
    item.relativePath = src.relativePath;
    item.title = src.title;
    record.pages.push(item);
  }
  const path = getPagesManifestPath(projectRoot);
  await FileService.writeText(path, JSON.stringify(record, null, 2));
}

/** 从已生成 HTML 文件推断顺序（无 manifest 时兜底） */
export function buildManifestFromFiles(files: ParsedFileEntry[], expectedPageCount: number = 0): PageManifest {
  const manifest = new PageManifest();
  manifest.expectedPageCount = expectedPageCount;
  const htmlFiles: ParsedFileEntry[] = [];
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      htmlFiles.push(files[i]);
    }
  }
  htmlFiles.sort((a: ParsedFileEntry, b: ParsedFileEntry) => {
    return compareHtmlPathOrder(a.relativePath, b.relativePath);
  });
  for (let i = 0; i < htmlFiles.length; i++) {
    const file = htmlFiles[i];
    const title = extractHtmlDisplayName(file.relativePath, file.content);
    manifest.pages.push(new PageManifestEntry(i + 1, file.relativePath, title));
  }
  return manifest;
}

function compareHtmlPathOrder(a: string, b: string): number {
  const rankA = htmlPathSortRank(a);
  const rankB = htmlPathSortRank(b);
  if (rankA !== rankB) {
    return rankA - rankB;
  }
  return a.localeCompare(b);
}

function htmlPathSortRank(path: string): number {
  const lower = normalizeRelativePath(path).toLowerCase();
  if (lower === 'index.html') {
    return 0;
  }
  if (lower === 'outline.html' || lower === 'toc.html') {
    return 1;
  }
  const slideMatch = /slide[-_]?(\d+)/i.exec(lower);
  if (slideMatch !== null && slideMatch[1] !== undefined) {
    return 100 + parseInt(slideMatch[1], 10);
  }
  const pageMatch = /page[-_]?(\d+)/i.exec(lower);
  if (pageMatch !== null && pageMatch[1] !== undefined) {
    return 200 + parseInt(pageMatch[1], 10);
  }
  return 500;
}

export function parsePageManifestXml(raw: string): PageManifest {
  const manifest = new PageManifest();
  const blockMatch = /<page_manifest>([\s\S]*?)<\/page_manifest>/i.exec(raw);
  const source = blockMatch !== null ? blockMatch[1] : raw;
  const pagePattern = /<page\s+([^>]+)\s*\/?>/gi;
  let matched: RegExpExecArray | null = pagePattern.exec(source);
  while (matched !== null) {
    const attrs = matched[1];
    const orderStr = extractXmlAttr(attrs, 'order');
    const path = extractXmlAttr(attrs, 'path');
    const title = extractXmlAttr(attrs, 'title');
    const summary = extractXmlAttr(attrs, 'summary');
    const order = orderStr.length > 0 ? parseInt(orderStr, 10) : manifest.pages.length + 1;
    const displayTitle = title.length > 0 ? title : (summary.length > 0 ? summary : path);
    if (path.length > 0) {
      manifest.pages.push(new PageManifestEntry(order, path, displayTitle));
    }
    matched = pagePattern.exec(source);
  }
  manifest.pages.sort((a: PageManifestEntry, b: PageManifestEntry) => a.order - b.order);
  if (manifest.expectedPageCount === 0) {
    manifest.expectedPageCount = manifest.pages.length;
  }
  return manifest;
}

function extractXmlAttr(attrs: string, name: string): string {
  const pattern = new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, 'i');
  const m = pattern.exec(attrs);
  if (m !== null && m[1] !== undefined) {
    return m[1].trim();
  }
  return '';
}

export function collectMissingManifestPages(manifest: PageManifest, files: ParsedFileEntry[]): string[] {
  const missing: string[] = [];
  const present: Set<string> = new Set();
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      present.add(path);
    }
  }
  for (let i = 0; i < manifest.pages.length; i++) {
    const expected = normalizeRelativePath(manifest.pages[i].relativePath).toLowerCase();
    if (!present.has(expected)) {
      missing.push(manifest.pages[i].relativePath);
    }
  }
  return missing;
}

export function countHtmlPagesInFiles(files: ParsedFileEntry[]): number {
  let count = 0;
  for (let i = 0; i < files.length; i++) {
    const path = normalizeRelativePath(files[i].relativePath).toLowerCase();
    if (path.endsWith('.html') || path.endsWith('.htm')) {
      count++;
    }
  }
  return count;
}
