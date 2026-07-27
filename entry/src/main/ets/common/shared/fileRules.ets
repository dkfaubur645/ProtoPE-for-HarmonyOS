import {
  PROTOPE_INTERNAL_DIR,
  PROTOPE_META_FILENAME
} from './constants';

/** 用户新建文件允许的扩展名（Web + 文本，对齐 spec §9.7） */
export const CREATE_FILE_EXTENSIONS: string[] = [
  '.html', '.css', '.js',
  '.svg', '.json', '.csv', '.md', '.txt', '.xml'
];

/** 用户上传允许的扩展名（含二进制资产） */
export const UPLOAD_FILE_EXTENSIONS: string[] = [
  '.html', '.css', '.js',
  '.svg', '.json', '.csv', '.md', '.txt', '.xml',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx',
  '.jpg', '.jpeg', '.png', '.webp', '.mp4',
  '.excalidraw'
];

/** 始终忽略的文件/目录名（对齐 spec §9.7） */
export const IGNORED_ENTRY_NAMES: string[] = [
  '.DS_Store',
  'node_modules',
  PROTOPE_META_FILENAME,
  PROTOPE_INTERNAL_DIR
];

export type FileKind = 'folder' | 'html' | 'css' | 'js' | 'image' | 'pdf' | 'text' | 'binary' | 'unknown';

/** 判断目录项是否应在文件树中隐藏 */
export function shouldIgnoreEntry(name: string): boolean {
  for (let i = 0; i < IGNORED_ENTRY_NAMES.length; i++) {
    if (IGNORED_ENTRY_NAMES[i] === name) {
      return true;
    }
  }
  return false;
}

const HIDDEN_SHARED_ASSET_NAMES: string[] = [
  'styles.css',
  'style.css',
  'script.js'
];

/** 资源管理器 UI 隐藏共享样式/脚本（磁盘仍保留，供预览与 AI 引用） */
export function shouldHideInFileTree(name: string, kind: FileKind): boolean {
  const lower = name.toLowerCase();
  for (let i = 0; i < HIDDEN_SHARED_ASSET_NAMES.length; i++) {
    if (lower === HIDDEN_SHARED_ASSET_NAMES[i]) {
      return true;
    }
  }
  if (kind === 'css' || kind === 'js') {
    const base = lower.replace(/\.(css|js)$/i, '');
    if (base === 'styles' || base === 'style' || base === 'script') {
      return true;
    }
  }
  return false;
}

/** 获取小写扩展名（含点），无扩展名返回空字符串 */
export function getExtension(fileName: string): string {
  const dotIndex = fileName.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === fileName.length - 1) {
    return '';
  }
  return fileName.substring(dotIndex).toLowerCase();
}

/** 校验新建文件名（非目录） */
export function isValidCreateFileName(fileName: string): boolean {
  if (fileName.length === 0 || fileName.indexOf('/') >= 0 || fileName.indexOf('\\') >= 0) {
    return false;
  }
  if (fileName.indexOf('..') >= 0) {
    return false;
  }
  const ext = getExtension(fileName);
  if (ext.length === 0) {
    return false;
  }
  for (let i = 0; i < CREATE_FILE_EXTENSIONS.length; i++) {
    if (CREATE_FILE_EXTENSIONS[i] === ext) {
      return true;
    }
  }
  return false;
}

/** 校验新建文件夹名 */
export function isValidFolderName(folderName: string): boolean {
  if (folderName.length === 0 || folderName.indexOf('/') >= 0 || folderName.indexOf('\\') >= 0) {
    return false;
  }
  if (folderName.indexOf('..') >= 0 || folderName.indexOf('.') === 0) {
    return false;
  }
  return true;
}

/** 校验上传文件名 */
export function isValidUploadFileName(fileName: string): boolean {
  const ext = getExtension(fileName);
  if (ext.length === 0) {
    return false;
  }
  for (let i = 0; i < UPLOAD_FILE_EXTENSIONS.length; i++) {
    if (UPLOAD_FILE_EXTENSIONS[i] === ext) {
      return true;
    }
  }
  return false;
}

/** 根据文件名推断图标类型 */
export function getFileKind(fileName: string, isDirectory: boolean): FileKind {
  if (isDirectory) {
    return 'folder';
  }
  const ext = getExtension(fileName);
  if (ext === '.html') {
    return 'html';
  }
  if (ext === '.css') {
    return 'css';
  }
  if (ext === '.js') {
    return 'js';
  }
  if (ext === '.jpg' || ext === '.jpeg' || ext === '.png' || ext === '.webp') {
    return 'image';
  }
  if (ext === '.pdf') {
    return 'pdf';
  }
  if (ext === '.md' || ext === '.txt' || ext === '.json' || ext === '.xml' || ext === '.csv' || ext === '.svg') {
    return 'text';
  }
  if (ext === '.doc' || ext === '.docx' || ext === '.xls' || ext === '.xlsx' || ext === '.mp4' || ext === '.excalidraw') {
    return 'binary';
  }
  return 'unknown';
}

/** 规范化相对路径（去 ./ 前缀、反斜杠、尾部斜杠） */
export function normalizeRelativePath(relativePath: string): string {
  let normalized = relativePath.trim().replace(/\\/g, '/');
  while (normalized.startsWith('./')) {
    normalized = normalized.substring(2);
  }
  while (normalized.startsWith('/')) {
    normalized = normalized.substring(1);
  }
  while (normalized.endsWith('/')) {
    normalized = normalized.substring(0, normalized.length - 1);
  }
  return normalized;
}

/** AI 写盘路径是否合法（相对项目根，禁止 .. 与绝对路径） */
export function isValidAiWritePath(relativePath: string): boolean {
  const normalized = normalizeRelativePath(relativePath);
  if (normalized.length === 0) {
    return false;
  }
  if (normalized.startsWith('..') || normalized.includes('/../')) {
    return false;
  }
  if (normalized.startsWith('/') || normalized.includes(':')) {
    return false;
  }
  if (normalized.startsWith('.protope/') || normalized === '.protope') {
    return false;
  }
  const ext = getExtension(normalized);
  return ext === '.html' || ext === '.css' || ext === '.js';
}

/** 文件种类对应的 HarmonyOS 官方图标资源 */
export function getFileKindIconResource(kind: FileKind): Resource {
  switch (kind) {
    case 'folder':
      return $r('sys.symbol.folder_fill');
    case 'html':
      return $r('app.media.worldclock');
    case 'css':
      return $r('sys.symbol.paintbrush');
    case 'js':
      return $r('sys.symbol.doc_text');
    case 'image':
      return $r('sys.symbol.picture');
    case 'pdf':
      return $r('sys.symbol.doc_text_fill');
    case 'text':
      return $r('sys.symbol.doc_plaintext');
    case 'binary':
      return $r('sys.symbol.archivebox_fill');
    default:
      return $r('sys.symbol.doc');
  }
}

/** @deprecated 使用 getFileKindIconResource，禁止 emoji 图标 */
export function getFileKindIcon(kind: FileKind): string {
  return '';
}
