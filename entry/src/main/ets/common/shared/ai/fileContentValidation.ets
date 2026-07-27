/** 过滤占位符/无效 AI 生成内容，对齐 Electron fileContentValidation */
import { ParsedFileEntry } from '../../../model/ChatTypes';

export class FileContentValidation {
  private static readonly STUB_TEXT_RE: RegExp =
    /^(\.{1,6}|…+|省略|占位|placeholder|todo|待补充|略)$/i;

  static isStubContent(path: string, content: string): boolean {
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      return true;
    }
    if (FileContentValidation.STUB_TEXT_RE.test(trimmed)) {
      return true;
    }
    const dot = path.lastIndexOf('.');
    const ext = dot >= 0 ? path.substring(dot + 1).toLowerCase() : '';
    if (ext === 'html') {
      if (trimmed.length < 20) {
        return true;
      }
      return !/<[a-z!/]/i.test(trimmed);
    }
    if (ext === 'css') {
      if (trimmed.length < 8) {
        return true;
      }
      return !/[{@]/.test(trimmed);
    }
    if (ext === 'js') {
      if (trimmed.length < 8) {
        return true;
      }
      return !/[a-z_$]/i.test(trimmed);
    }
    return trimmed.length < 10;
  }

  static filterValid(files: ParsedFileEntry[]): ParsedFileEntry[] {
    const valid: ParsedFileEntry[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!FileContentValidation.isStubContent(file.relativePath, file.content)) {
        valid.push(file);
      }
    }
    return valid;
  }
}
