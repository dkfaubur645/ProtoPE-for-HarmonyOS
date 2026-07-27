/** 项目元数据文件名（工作区根目录） */
export const PROTOPE_META_FILENAME: string = '.protope.json';

/** 项目内部数据目录名 */
export const PROTOPE_INTERNAL_DIR: string = '.protope';

/** 最近项目列表文件名 */
export const RECENT_PROJECTS_FILENAME: string = 'recent-projects.json';

/** 工作区父目录（位于应用沙箱 filesDir 下） */
export const WORKSPACES_DIR: string = 'workspaces';

/** 用户数据目录（位于应用沙箱 filesDir 下） */
export const USER_DATA_DIR: string = 'userData';

/** 最近项目列表最大条目数 */
export const MAX_RECENT_PROJECTS: number = 20;

/** 新建项目默认显示名称 */
export const DEFAULT_PROJECT_NAME: string = '未命名项目';

/** 与 app.color.page_background 一致，供 EntryAbility 窗口 API 使用 */
export const PAGE_BACKGROUND_COLOR: string = '#F8F8F8';
export const PRIMARY_TEXT_COLOR: string = '#1A1A1A';

/** 应用顶栏高度（vp），与 2in1 系统窗口三键垂直对齐 */
export const APP_NAV_BAR_HEIGHT: number = 48;

/** 与 WindowChromeService.setDecorButtonStyle 中 buttonBackgroundSize 一致 */
export const WINDOW_DECOR_BUTTON_SIZE: number = 28;
export const WINDOW_DECOR_ICON_SIZE: number = 16;

/** 工作区主内容区距窗口边缘留白（vp），与资源管理器左缘对齐 */
export const WORKSPACE_OUTER_PADDING: number = 8;
/** 工作区面板圆角与间距（vp） */
export const WORKSPACE_PANEL_RADIUS: number = 12;
export const WORKSPACE_PANEL_GAP: number = 8;
/** 预览白卡片内 Web 区与四边的统一留白（vp） */
export const WORKSPACE_PREVIEW_INSET: number = 12;
/** 面板间隙拖拽热区宽度（vp，覆盖侧栏之间的空白区域） */
export const WORKSPACE_RESIZE_HIT_WIDTH: number = 12;
/** 预览欢迎态 Lottie 展示边长（vp），原资源 512×512 的 25% */
export const PREVIEW_WELCOME_LOTTIE_SIZE: number = 128;

/** 设置子窗口相对主窗口的尺寸比例 */
export const SETTINGS_WINDOW_WIDTH_RATIO: number = 0.5;
export const SETTINGS_WINDOW_HEIGHT_RATIO: number = 0.6;
/** 设置子窗口最小尺寸（vp） */
export const SETTINGS_WINDOW_MIN_WIDTH: number = 480;
export const SETTINGS_WINDOW_MIN_HEIGHT: number = 360;

/** 默认三文件（对齐 spec §8.1 / §18.3） */
export const DEFAULT_PROTOTYPE_FILES: string[] = ['index.html', 'styles.css', 'script.js'];

/** .protope 包格式常量（对齐 spec §14） */
export const PROTOPE_PACKAGE_FORMAT: string = 'protope-package';
export const PROTOPE_PACKAGE_VERSION: number = 1;
export const PROTOPE_PACKAGE_EXPORTED_BY: string = 'ProtoPE';
export const MANIFEST_FILENAME: string = 'manifest.json';
export const PACKAGE_PROTOTYPE_DIR: string = 'prototype';
export const PACKAGE_META_DIR: string = 'meta';
export const META_PROJECT_FILENAME: string = 'project.json';
export const CHAT_HISTORY_FILENAME: string = 'chat-history.json';
export const REQUIREMENTS_FILENAME: string = '需求明细.json';
export const REQUIREMENTS_ATTACHMENTS_DIR: string = 'requirements-attachments';
export const PACKAGES_STAGING_DIR: string = 'packages/staging';
export const PACKAGES_TEMP_DIR: string = 'packages/temp';

/** 专家对话持久化目录（userData 下） */
export const EXPERT_CHAT_DIR: string = 'expert-chat';
export const EXPERT_CONVERSATIONS_FILENAME: string = 'conversations.json';
export const EXPERT_PROFILES_PREF_KEY: string = 'expert-profiles';
export const WEB_SEARCH_PREF_KEY: string = 'web-search-config';
export const MODEL_CONFIG_KEY: string = 'model-config-v3';
export const WEB_SEARCH_API_KEY_SLOT: string = 'web_search_api_key';
export const WEB_SEARCH_RESULT_COUNT_DEFAULT: number = 5;

/** 新建项目默认 meta 文件内容 */
export const DEFAULT_CHAT_HISTORY_JSON: string = '{"messages":[]}';
export const DEFAULT_REQUIREMENTS_JSON: string = '{"version":1,"items":[]}';

/** 包文件扩展名 */
export const PROTOPE_PACKAGE_EXT: string = '.protope';
export const PROTOPE_PREVIEW_EXT: string = '.protopep';
export const PROTOPE_TEMPLATE_EXT: string = '.protopet';
export const TEMPLATE_METADATA_FILENAME: string = 'template.json';

/** 模板库目录（userData 下） */
export const TEMPLATE_LIBRARY_DIR: string = 'template-library';
export const TEMPLATE_LIBRARY_INDEX: string = 'templates.json';

/** 快捷键 Preferences 键 */
export const SHORTCUTS_PREF_KEY: string = 'shortcut-map';

/** 模板导出占位风格摘要（AI 润色延后至后续阶段） */
export const DEFAULT_TEMPLATE_STYLE_SUMMARY: string =
  '该模板尚未生成设计风格摘要，可在后续版本中由 AI 自动分析项目 HTML/CSS/JS 后填充。';
