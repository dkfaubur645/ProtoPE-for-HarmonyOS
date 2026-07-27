import { DEFAULT_WELCOME_HTML } from '@shared/project/defaultProjectFiles'

export const APP_NAME = 'ProtoPE'
export const APP_VERSION: string = __APP_VERSION__

export const DEFAULT_WINDOW = {
  width: 960,
  height: 640,
  minWidth: 960,
  minHeight: 640
} as const

export const SETTINGS_WINDOW = {
  width: 760,
  height: 620,
  minWidth: 720,
  minHeight: 520
} as const

export const TITLEBAR_HEIGHT = 40

export const WEB_PROTOTYPE_EXTENSIONS = ['.html', '.css', '.js'] as const
export type WebPrototypeExtension = (typeof WEB_PROTOTYPE_EXTENSIONS)[number]

/**
 * 允许 AI 生成的文本类支撑资源（不含二进制）。
 * 二进制资源（图片/字体/音视频/Office）只能由用户在资源管理器上传，AI 仅可引用，不可生成。
 */
export const PROTOTYPE_TEXT_ASSET_EXTENSIONS = [
  '.svg',
  '.json',
  '.csv',
  '.md',
  '.txt',
  '.xml'
] as const
export type PrototypeTextAssetExtension = (typeof PROTOTYPE_TEXT_ASSET_EXTENSIONS)[number]

/** AI 允许写入磁盘的所有扩展名（HTML + CSS + JS + 文本资源）。 */
export const PROTOTYPE_AI_WRITABLE_EXTENSIONS = [
  ...WEB_PROTOTYPE_EXTENSIONS,
  ...PROTOTYPE_TEXT_ASSET_EXTENSIONS
] as const
export type PrototypeAIWritableExtension = (typeof PROTOTYPE_AI_WRITABLE_EXTENSIONS)[number]

export function isPrototypeAIWritableExtension(ext: string): boolean {
  return (PROTOTYPE_AI_WRITABLE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())
}

export const UPLOADABLE_ASSET_EXTENSIONS = [
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.mp4'
] as const
export type UploadableAssetExtension = (typeof UPLOADABLE_ASSET_EXTENSIONS)[number]

export const DIAGRAM_SOURCE_EXTENSION = '.excalidraw'

export const ALLOWED_EXTENSIONS = [
  ...WEB_PROTOTYPE_EXTENSIONS,
  ...UPLOADABLE_ASSET_EXTENSIONS,
  '.md',
  DIAGRAM_SOURCE_EXTENSION
] as const
export type AllowedExtension = (typeof ALLOWED_EXTENSIONS)[number]

export function isWebPrototypeExtension(ext: string): boolean {
  return (WEB_PROTOTYPE_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())
}

export function isProjectUploadExtension(ext: string): boolean {
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())
}

export const UPLOADABLE_FILE_DIALOG_EXTENSIONS = [
  'html',
  'css',
  'js',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'mp4'
] as const

export const DEFAULT_HTML_TEMPLATE = DEFAULT_WELCOME_HTML

export const IGNORED_NAMES = new Set(['.DS_Store', 'node_modules', '.protope.json', '.protope'])

export const PROJECT_META_DIR = '.protope'
export const PROTOPE_PROJECT_META_FILE = '.protope.json'
export const CHAT_HISTORY_FILENAME = 'chat-history.json'
export const TEMPLATE_METADATA_FILENAME = 'template.json'
export const REQUIREMENTS_FILENAME = '需求明细.json'
export const REQUIREMENTS_ATTACHMENTS_DIR = 'requirements-attachments'
export const REQUIREMENT_ATTACHMENT_MAX_BYTES = 100 * 1024 * 1024


/** 项目根目录更新日志文件名 */
export const CHANGELOG_FILENAME = '更新日志.md'

export const PROTOPE_PACKAGE_EXTENSION = '.protope'
export const PROTOPE_PREVIEW_PACKAGE_EXTENSION = '.protopep'
export const PROTOPE_TEMPLATE_PACKAGE_EXTENSION = '.protopet'
export const PROTOPE_PACKAGE_EXTENSIONS = [
  PROTOPE_PACKAGE_EXTENSION,
  PROTOPE_PREVIEW_PACKAGE_EXTENSION
] as const
export const PROTOPE_TEMPLATE_SOURCE_EXTENSIONS = [
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION
] as const
export const PROTOPE_IMPORTABLE_PACKAGE_EXTENSIONS = [
  PROTOPE_PACKAGE_EXTENSION,
  PROTOPE_PREVIEW_PACKAGE_EXTENSION,
  PROTOPE_TEMPLATE_PACKAGE_EXTENSION
] as const
export const PROTOPE_PACKAGE_MANIFEST = 'manifest.json'
export const PROTOPE_PACKAGE_PROTOTYPE_DIR = 'prototype'
export const PROTOPE_PACKAGE_META_DIR = 'meta'
export const PROTOPE_PACKAGE_FORMAT = 'protope-package'
export const PROTOPE_PACKAGE_VERSION = 1

export const EXPERT_CHAT_DIR = 'expert-chat'
export const EXPERT_CONVERSATIONS_FILENAME = 'conversations.json'
export const USER_PREFERENCES_DIR = 'user-preferences'
export const TEMPLATE_LIBRARY_DIR = 'templates'
export const TEMPLATE_LIBRARY_INDEX = 'templates.json'

export const EXPERT_WINDOW = {
  width: 1108,
  height: 720,
  minWidth: 800,
  minHeight: 560
} as const

export const HELP_MANUAL_WINDOW = {
  width: 960,
  height: 680,
  minWidth: 720,
  minHeight: 480
} as const

export const DIAGRAM_WINDOW = {
  width: 1180,
  height: 760,
  minWidth: 900,
  minHeight: 620
} as const

export const HELP_MANUAL_LAYOUT = {
  sidebarWidth: 240
} as const

/** Expert chat main column layout (px). */
export const EXPERT_CHAT_LAYOUT = {
  contentMaxWidth: 800,
  compactThreshold: 848,
  edgePadding: 24,
  sidebarWidth: 260
} as const
