/** Markdown 块类型 */
export type MarkdownBlockKind = 'paragraph' | 'heading' | 'code' | 'ul' | 'ol' | 'quote' | 'hr' | 'table';

/** Markdown 块 */
export class MarkdownBlock {
  kind: MarkdownBlockKind = 'paragraph';
  level: number = 1;
  text: string = '';
  items: string[] = [];
  rows: string[][] = [];
}

/** 行内片段 */
export class MarkdownInlineSegment {
  kind: 'text' | 'bold' | 'italic' | 'code' | 'link' = 'text';
  text: string = '';
  href: string = '';
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length > 0 && trimmed.charAt(0) === '|';
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) {
    return false;
  }
  return /^\|?[\s\-:|]+\|?$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.charAt(0) === '|') {
    trimmed = trimmed.substring(1);
  }
  if (trimmed.length > 0 && trimmed.charAt(trimmed.length - 1) === '|') {
    trimmed = trimmed.substring(0, trimmed.length - 1);
  }
  const parts = trimmed.split('|');
  const cells: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    cells.push(parts[i].trim());
  }
  return cells;
}

function isBlockStartLine(line: string): boolean {
  const trimmed = line.trimStart();
  if (isTableRow(line)) {
    return true;
  }
  if (trimmed.startsWith('```')) {
    return true;
  }
  if (trimmed.startsWith('#')) {
    return true;
  }
  if (/^(\*\*\*|---|___)\s*$/.test(trimmed)) {
    return true;
  }
  if (/^[-*+]\s+/.test(trimmed)) {
    return true;
  }
  if (/^\d+\.\s+/.test(trimmed)) {
    return true;
  }
  if (trimmed.startsWith('>')) {
    return true;
  }
  return false;
}

/** 将 Markdown 文本解析为块列表（支持流式不完整内容） */
const MAX_MARKDOWN_PARSE_LENGTH: number = 48000;
const MAX_MARKDOWN_BLOCKS: number = 400;

export function parseMarkdownBlocks(source: string): MarkdownBlock[] {
  if (source.length === 0) {
    return [];
  }
  const normalized = source.length > MAX_MARKDOWN_PARSE_LENGTH ?
    source.substring(0, MAX_MARKDOWN_PARSE_LENGTH) : source;
  const blocks: MarkdownBlock[] = [];
  const lines = normalized.split('\n');
  let index = 0;
  while (index < lines.length && blocks.length < MAX_MARKDOWN_BLOCKS) {
    const line = lines[index];
    const trimmedStart = line.trimStart();
    if (trimmedStart.startsWith('```')) {
      index++;
      const codeLines: string[] = [];
      let closed = false;
      while (index < lines.length) {
        if (lines[index].trimStart().startsWith('```')) {
          closed = true;
          index++;
          break;
        }
        codeLines.push(lines[index]);
        index++;
      }
      const codeBlock = new MarkdownBlock();
      codeBlock.kind = 'code';
      codeBlock.text = codeLines.join('\n');
      blocks.push(codeBlock);
      if (!closed && codeLines.length === 0 && index >= lines.length) {
        break;
      }
      continue;
    }
    if (isTableRow(line)) {
      const rows: string[][] = [];
      while (index < lines.length && isTableRow(lines[index])) {
        if (!isTableSeparator(lines[index])) {
          rows.push(parseTableRow(lines[index]));
        }
        index++;
      }
      if (rows.length > 0) {
        const tableBlock = new MarkdownBlock();
        tableBlock.kind = 'table';
        tableBlock.rows = rows;
        blocks.push(tableBlock);
      }
      continue;
    }
    if (line.startsWith('#')) {
      let level = 0;
      while (level < line.length && line.charAt(level) === '#') {
        level++;
      }
      if (level > 0 && level <= 6 && (line.length === level || line.charAt(level) === ' ')) {
        const heading = new MarkdownBlock();
        heading.kind = 'heading';
        heading.level = level;
        heading.text = line.substring(level).trimStart();
        blocks.push(heading);
        index++;
        continue;
      }
    }
    if (/^(\*\*\*|---|___)\s*$/.test(line.trim())) {
      const hr = new MarkdownBlock();
      hr.kind = 'hr';
      blocks.push(hr);
      index++;
      continue;
    }
    if (/^[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*+]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*+]\s+/, ''));
        index++;
      }
      const listBlock = new MarkdownBlock();
      listBlock.kind = 'ul';
      listBlock.items = items;
      blocks.push(listBlock);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s+/, ''));
        index++;
      }
      const listBlock = new MarkdownBlock();
      listBlock.kind = 'ol';
      listBlock.items = items;
      blocks.push(listBlock);
      continue;
    }
    if (line.startsWith('>')) {
      const quoteLines: string[] = [];
      while (index < lines.length && lines[index].startsWith('>')) {
        quoteLines.push(lines[index].replace(/^>\s?/, ''));
        index++;
      }
      const quote = new MarkdownBlock();
      quote.kind = 'quote';
      quote.text = quoteLines.join('\n');
      blocks.push(quote);
      continue;
    }
    if (line.trim().length === 0) {
      index++;
      continue;
    }
    const paragraphLines: string[] = [];
    while (index < lines.length && lines[index].trim().length > 0 && !isBlockStartLine(lines[index])) {
      paragraphLines.push(lines[index]);
      index++;
    }
    const paragraph = new MarkdownBlock();
    paragraph.kind = 'paragraph';
    paragraph.text = paragraphLines.join('\n');
    blocks.push(paragraph);
  }
  return blocks;
}

/** 解析行内 Markdown（粗体/斜体/行内代码/链接） */
export function parseInlineSegments(line: string): MarkdownInlineSegment[] {
  const segments: MarkdownInlineSegment[] = [];
  if (line.length === 0) {
    return segments;
  }
  let cursor = 0;
  while (cursor < line.length) {
    const rest = line.substring(cursor);
    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)/.exec(rest);
    if (linkMatch !== null) {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'link';
      seg.text = linkMatch[1];
      seg.href = linkMatch[2];
      segments.push(seg);
      cursor += linkMatch[0].length;
      continue;
    }
    const codeMatch = /^`([^`]+)`/.exec(rest);
    if (codeMatch !== null) {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'code';
      seg.text = codeMatch[1];
      segments.push(seg);
      cursor += codeMatch[0].length;
      continue;
    }
    const boldMatch = /^\*\*([^*]+)\*\*/.exec(rest);
    if (boldMatch !== null) {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'bold';
      seg.text = boldMatch[1];
      segments.push(seg);
      cursor += boldMatch[0].length;
      continue;
    }
    const italicMatch = /^\*([^*]+)\*/.exec(rest);
    if (italicMatch !== null) {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'italic';
      seg.text = italicMatch[1];
      segments.push(seg);
      cursor += italicMatch[0].length;
      continue;
    }
    const nextSpecial = rest.search(/[\[*`]/);
    const plainEnd = nextSpecial >= 0 ? nextSpecial : rest.length;
    const plainText = rest.substring(0, plainEnd);
    if (plainText.length > 0) {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'text';
      seg.text = plainText;
      segments.push(seg);
      cursor += plainText.length;
    } else {
      const seg = new MarkdownInlineSegment();
      seg.kind = 'text';
      seg.text = rest.charAt(0);
      segments.push(seg);
      cursor++;
    }
  }
  return segments;
}
