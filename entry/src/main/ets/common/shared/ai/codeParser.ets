import { CodeParseResult, ParsedFileEntry, ProtopeMode } from '../../../model/ChatTypes';
import { FileContentValidation } from './fileContentValidation';
import { normalizeRelativePath } from '../fileRules';
import { hilog } from '@kit.PerformanceAnalysisKit';

const TAG: string = 'CodeParser';
const DOMAIN: number = 0x0000;

const MODE_ANSWER: string = '<!-- protope:mode=answer -->';
const MODE_GENERATE: string = '<!-- protope:mode=generate -->';
const FILE_TAG_REGEX: RegExp = /<file\s+path=["']([^"']+)["'][^>]*>([\s\S]*?)<\/file>/gi;

class FenceInfo {
  lang: string = '';
  filename: string = '';
}

/** 解析 AI 回复中的 mode 标记、<files> 块，对齐 spec §11.4 */
export class CodeParser {
  static parseAssistantResponse(raw: string): CodeParseResult {
    const result = new CodeParseResult();
    result.mode = CodeParser.detectMode(raw);
    result.files = CodeParser.extractFiles(raw);
    result.displayText = CodeParser.buildDisplayText(raw);
    return result;
  }

  /** 主内容无文件时，尝试从思考内容或 fenced 代码块恢复 */
  static parseWithFallback(content: string, thinking: string = ''): CodeParseResult {
    const combined = CodeParser.mergeBuffers(content, thinking);
    const merged = CodeParser.parseAssistantResponse(combined);
    if (merged.files.length > 0) {
      return merged;
    }
    const primary = CodeParser.parseAssistantResponse(content);
    if (primary.files.length > 0) {
      return primary;
    }
    const trimmedThinking = thinking.trim();
    if (trimmedThinking.length > 0) {
      return CodeParser.parseAssistantResponse(trimmedThinking);
    }
    return primary;
  }

  static mergeBuffers(content: string, thinking: string): string {
    const parts: string[] = [];
    if (content.trim().length > 0) {
      parts.push(content);
    }
    if (thinking.trim().length > 0) {
      parts.push(thinking);
    }
    return parts.join('\n\n');
  }

  /** 各文件类型生成/写入状态（不含代码内容） */
  static formatFileTypeStatus(files: ParsedFileEntry[], writtenPaths: string[] = []): string {
    if (files.length === 0) {
      return '等待模型返回文件…';
    }
    const writtenSet: Set<string> = new Set();
    for (let i = 0; i < writtenPaths.length; i++) {
      writtenSet.add(writtenPaths[i]);
    }
    const lines: string[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const ext = CodeParser.fileExtension(file.relativePath);
      let typeLabel = ext.toUpperCase();
      if (ext === 'html') {
        typeLabel = 'HTML';
      } else if (ext === 'css') {
        typeLabel = 'CSS';
      } else if (ext === 'js') {
        typeLabel = 'JS';
      }
      const status = writtenSet.has(file.relativePath) ? '已写入' : '已生成';
      lines.push(`${typeLabel} · ${file.relativePath} · ${status}`);
    }
    return lines.join('\n');
  }

  static buildBriefSummary(files: ParsedFileEntry[]): string {
    if (files.length === 0) {
      return '';
    }
    return `已生成 ${files.length} 个文件，请在左侧文件树查看并预览。`;
  }

  static buildGenerationSummary(files: ParsedFileEntry[], introRaw: string): string {
    if (files.length === 0) {
      return '生成完成，但未能将代码写入项目。';
    }
    const names: string[] = [];
    for (let i = 0; i < files.length; i++) {
      names.push(files[i].relativePath);
    }
    const intro = CodeParser.formatGenerationIntro(introRaw);
    const lines: string[] = [];
    lines.push(intro.length > 0 ? intro : '原型已生成完成。');
    lines.push('');
    lines.push(`共 ${files.length} 个文件：${names.join('、')}`);
    lines.push('');
    lines.push('可在左侧文件树查看，双击 HTML 文件预览。');
    return lines.join('\n');
  }

  static formatGenerationIntro(raw: string): string {
    let text = CodeParser.buildDisplayText(raw);
    text = text.replace(/<!--[\s\S]*?-->/g, '').trim();
    if (text.length === 0) {
      return '';
    }
    if (/<\/?[a-z][^>]*>/i.test(text)) {
      return '';
    }
    if (text.length > 320) {
      return `${text.substring(0, 320).trim()}…`;
    }
    return text;
  }

  static detectMode(content: string): ProtopeMode {
    if (content.indexOf(MODE_GENERATE) >= 0) {
      return 'generate';
    }
    if (content.indexOf(MODE_ANSWER) >= 0) {
      return 'answer';
    }
    if (CodeParser.extractFiles(content).length > 0) {
      return 'generate';
    }
    return 'unknown';
  }

  static extractFiles(content: string): ParsedFileEntry[] {
    const raw = CodeParser.extractAllRaw(content);
    const valid = FileContentValidation.filterValid(raw);
    if (raw.length > 0 && valid.length === 0) {
      hilog.warn(DOMAIN, TAG, 'all %{public}d parsed files filtered as stub', raw.length);
    }
    return valid.length > 0 ? valid : raw;
  }

  private static extractAllRaw(content: string): ParsedFileEntry[] {
    const fromBlocks = CodeParser.extractXmlFilesFromBlocks(content);
    if (fromBlocks.length > 0) {
      return fromBlocks;
    }
    const fromLoose = CodeParser.extractLooseXmlFiles(content);
    if (fromLoose.length > 0) {
      return fromLoose;
    }
    return CodeParser.extractFencedFiles(content);
  }

  private static extractXmlFilesFromBlocks(content: string): ParsedFileEntry[] {
    const files: ParsedFileEntry[] = [];
    let searchFrom = 0;
    while (searchFrom < content.length) {
      const blockStart = content.indexOf('<files>', searchFrom);
      if (blockStart < 0) {
        break;
      }
      const blockEnd = content.indexOf('</files>', blockStart);
      if (blockEnd < 0) {
        const partial = content.substring(blockStart + '<files>'.length);
        CodeParser.parseFileTags(partial, files, true);
        break;
      }
      const block = content.substring(blockStart + '<files>'.length, blockEnd);
      CodeParser.parseFileTags(block, files, false);
      searchFrom = blockEnd + '</files>'.length;
    }
    return files;
  }

  private static parseFileTags(block: string, out: ParsedFileEntry[], salvageTail: boolean = false): void {
    let cursor = 0;
    while (cursor < block.length) {
      const tagStart = block.indexOf('<file', cursor);
      if (tagStart < 0) {
        break;
      }
      const openEnd = block.indexOf('>', tagStart);
      if (openEnd < 0) {
        break;
      }
      const openTag = block.substring(tagStart, openEnd + 1);
      const path = CodeParser.extractAttribute(openTag, 'path');
      const closeTag = block.indexOf('</file>', openEnd);
      if (closeTag < 0) {
        if (salvageTail && path.length > 0) {
          let fileContent = block.substring(openEnd + 1);
          if (fileContent.startsWith('\n')) {
            fileContent = fileContent.substring(1);
          }
          CodeParser.pushFile(out, path, CodeParser.stripMarkdownCodeFence(fileContent));
        }
        break;
      }
      let fileContent = block.substring(openEnd + 1, closeTag);
      if (fileContent.startsWith('\n')) {
        fileContent = fileContent.substring(1);
      }
      if (path.length > 0) {
        CodeParser.pushFile(out, path, CodeParser.stripMarkdownCodeFence(fileContent));
      }
      cursor = closeTag + '</file>'.length;
    }
  }

  /** 解析无 <files> 包裹的 <file path="..."> 及 ```xml 围栏 */
  private static extractLooseXmlFiles(content: string): ParsedFileEntry[] {
    const files: ParsedFileEntry[] = [];
    const xmlSource = CodeParser.extractXmlSource(content);
    if (xmlSource !== null) {
      CodeParser.parseFileTagsWithRegex(xmlSource, files);
    }
    if (files.length === 0 && content.indexOf('<file') >= 0) {
      CodeParser.parseFileTagsWithRegex(content, files);
    }
    return files;
  }

  private static extractXmlSource(text: string): string | null {
    const fenced = /```(?:xml)?\s*\r?\n([\s\S]*?)```/i.exec(text);
    if (fenced !== null) {
      const inner = fenced[1].trim();
      if (/<file\s+path=/i.test(inner) || /<files[\s>]/i.test(inner)) {
        return inner;
      }
    }
    const complete = /<files[\s\S]*?<\/files>/i.exec(text);
    if (complete !== null) {
      return complete[0];
    }
    if (/<file\s+path=/i.test(text)) {
      return text;
    }
    return null;
  }

  private static parseFileTagsWithRegex(source: string, out: ParsedFileEntry[]): void {
    const regex = new RegExp(FILE_TAG_REGEX.source, FILE_TAG_REGEX.flags);
    let match = regex.exec(source);
    while (match !== null) {
      const path = match[1].trim();
      let fileContent = match[2];
      if (fileContent.startsWith('\n')) {
        fileContent = fileContent.substring(1);
      }
      if (path.length > 0 && CodeParser.isAllowedWriteExt(path)) {
        CodeParser.pushFile(out, path, CodeParser.stripMarkdownCodeFence(fileContent));
      }
      match = regex.exec(source);
    }
  }

  private static pushFile(out: ParsedFileEntry[], path: string, content: string): void {
    const normalized = normalizeRelativePath(path);
    if (normalized.length === 0) {
      return;
    }
    out.push(new ParsedFileEntry(normalized, content));
  }

  private static stripMarkdownCodeFence(content: string): string {
    let text = content.trim();
    const fenceStart = /^```[a-zA-Z0-9_-]*\s*/.exec(text);
    if (fenceStart !== null) {
      text = text.substring(fenceStart[0].length);
    }
    if (text.endsWith('```')) {
      text = text.substring(0, text.length - 3);
    }
    return text.trim();
  }

  private static isAllowedWriteExt(path: string): boolean {
    const ext = CodeParser.fileExtension(path);
    return ext === 'html' || ext === 'css' || ext === 'js';
  }

  static extractAttribute(tagText: string, attrName: string): string {
    const patterns: string[] = [`${attrName}="`, `${attrName}='`];
    for (let i = 0; i < patterns.length; i++) {
      const pattern = patterns[i];
      const start = tagText.indexOf(pattern);
      if (start < 0) {
        continue;
      }
      const quote = pattern.charAt(pattern.length - 1);
      const valueStart = start + pattern.length;
      const valueEnd = tagText.indexOf(quote, valueStart);
      if (valueEnd > valueStart) {
        return tagText.substring(valueStart, valueEnd);
      }
    }
    return '';
  }

  static buildDisplayText(raw: string): string {
    let text = raw;
    text = CodeParser.removeBlocks(text, '<files>', '</files>');
    text = CodeParser.removeFileTagBlocks(text);
    text = text.replace(MODE_ANSWER, '');
    text = text.replace(MODE_GENERATE, '');
    text = CodeParser.removeBlocks(text, '<plan>', '</plan>');
    text = CodeParser.removeFencedBlocks(text);
    return text.trim();
  }

  private static removeFileTagBlocks(text: string): string {
    return text.replace(/<file\s+path=["'][^"']+["'][^>]*>[\s\S]*?<\/file>/gi, '');
  }

  private static removeFencedBlocks(text: string): string {
    let result = text;
    const pattern = /```[\s\S]*?```/g;
    let match = pattern.exec(result);
    while (match !== null) {
      result = result.replace(match[0], '');
      match = pattern.exec(result);
    }
    return result;
  }

  private static extractFencedFiles(content: string): ParsedFileEntry[] {
    const byPath: Map<string, ParsedFileEntry> = new Map();
    const pattern = /```([^\n`]*)(?:\r?\n|\s)([\s\S]*?)```/g;
    let match = pattern.exec(content);
    while (match !== null) {
      const info = match[1].trim();
      const body = match[2];
      if (body.trim().length === 0) {
        match = pattern.exec(content);
        continue;
      }
      const parsed = CodeParser.parseFenceInfo(info);
      if (parsed === null) {
        match = pattern.exec(content);
        continue;
      }
      if (parsed.lang === 'json' || parsed.lang === 'xml') {
        match = pattern.exec(content);
        continue;
      }
      let filename = parsed.filename;
      if (filename === undefined || filename.length === 0) {
        filename = CodeParser.inferFilenameFromFenceBody(body);
      }
      if (filename === undefined || filename.length === 0) {
        filename = CodeParser.inferFilenameFromContext(content, match.index);
      }
      if (filename === undefined || filename.length === 0) {
        filename = CodeParser.defaultFilenameForLang(parsed.lang);
      }
      if (filename.length === 0) {
        match = pattern.exec(content);
        continue;
      }
      const ext = CodeParser.fileExtension(filename);
      if (ext !== 'html' && ext !== 'css' && ext !== 'js') {
        match = pattern.exec(content);
        continue;
      }
      const fileContent = CodeParser.stripMarkdownFenceWrapper(body).trimEnd();
      byPath.set(filename, new ParsedFileEntry(normalizeRelativePath(filename), fileContent));
      match = pattern.exec(content);
    }
    const files: ParsedFileEntry[] = [];
    byPath.forEach((entry: ParsedFileEntry) => {
      files.push(entry);
    });
    return files;
  }

  private static parseFenceInfo(info: string): FenceInfo | null {
    if (info.length === 0) {
      return null;
    }
    const filenameAttr = /filename=["']([^"']+)["']/i.exec(info);
    if (filenameAttr !== null && filenameAttr[1].length > 0) {
      const parts = info.split(/\s+/);
      const lang = parts.length > 0 ? parts[0].toLowerCase() : '';
      const resolvedLang = lang.length > 0 ? lang : CodeParser.guessLangFromFilename(filenameAttr[1]);
      const result = new FenceInfo();
      result.lang = resolvedLang;
      result.filename = filenameAttr[1];
      return result;
    }
    const parts = info.split(/\s+/).filter((part: string) => part.length > 0);
    if (parts.length === 0) {
      return null;
    }
    const lang = parts[0].toLowerCase();
    if (parts.length > 1 && /\.(html|css|js)$/i.test(parts[1])) {
      const result = new FenceInfo();
      result.lang = lang.length > 0 ? lang : CodeParser.guessLangFromFilename(parts[1]);
      result.filename = parts[1];
      return result;
    }
    if (lang === 'html' || lang === 'css' || lang === 'js' || lang === 'javascript') {
      const result = new FenceInfo();
      result.lang = lang === 'javascript' ? 'js' : lang;
      return result;
    }
    return null;
  }

  private static inferFilenameFromFenceBody(body: string): string {
    const lines = body.split('\n');
    const max = lines.length > 3 ? 3 : lines.length;
    let firstLines = '';
    for (let i = 0; i < max; i++) {
      firstLines += lines[i] + '\n';
    }
    const patterns: RegExp[] = [
      /<!--\s*file:\s*([^\s>]+)\s*-->/i,
      /\/\/\s*file:\s*([^\s]+)/i,
      /\/\*\s*file:\s*([^\s*]+)\s*\*\//i
    ];
    for (let i = 0; i < patterns.length; i++) {
      const hit = patterns[i].exec(firstLines);
      if (hit !== null && hit[1].length > 0 && /\.(html|css|js)$/i.test(hit[1])) {
        return hit[1];
      }
    }
    return '';
  }

  private static inferFilenameFromContext(text: string, fenceIndex: number): string {
    const start = fenceIndex > 240 ? fenceIndex - 240 : 0;
    const before = text.substring(start, fenceIndex);
    const patterns: RegExp[] = [
      /(?:^|\n)\s*#{1,3}\s*`?([^\s`]+\.(?:html|css|js))`?\s*$/im,
      /(?:^|\n)\s*\*\*([^\s*]+\.(?:html|css|js))\*\*\s*$/im,
      /(?:file|文件名|文件)[:：]\s*([^\s]+\.(?:html|css|js))/i
    ];
    let lastHit = '';
    for (let i = 0; i < patterns.length; i++) {
      const pattern = patterns[i];
      let hit = pattern.exec(before);
      while (hit !== null) {
        if (hit[1].length > 0) {
          lastHit = hit[1];
        }
        hit = pattern.exec(before);
      }
    }
    return lastHit;
  }

  private static defaultFilenameForLang(lang: string): string {
    if (lang === 'css') {
      return 'styles.css';
    }
    if (lang === 'js' || lang === 'javascript') {
      return 'script.js';
    }
    if (lang === 'html') {
      return 'index.html';
    }
    return '';
  }

  private static guessLangFromFilename(filename: string): string {
    const ext = CodeParser.fileExtension(filename);
    if (ext === 'css') {
      return 'css';
    }
    if (ext === 'js') {
      return 'js';
    }
    return 'html';
  }

  private static fileExtension(filename: string): string {
    const dot = filename.lastIndexOf('.');
    if (dot < 0) {
      return '';
    }
    return filename.substring(dot + 1).toLowerCase();
  }

  private static stripMarkdownFenceWrapper(content: string): string {
    const trimmed = content.trim();
    const fenced = /^```(?:html|css|js|javascript)?[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(trimmed);
    if (fenced !== null) {
      return fenced[1];
    }
    let result = content.replace(/^```(?:html|css|js|javascript)?[ \t]*\r?\n/i, '');
    result = result.replace(/\r?\n```\s*$/i, '');
    return result;
  }

  private static removeBlocks(text: string, openTag: string, closeTag: string): string {
    let result = text;
    while (true) {
      const start = result.indexOf(openTag);
      if (start < 0) {
        break;
      }
      const end = result.indexOf(closeTag, start);
      if (end < 0) {
        break;
      }
      result = result.substring(0, start) + result.substring(end + closeTag.length);
    }
    return result;
  }
}
