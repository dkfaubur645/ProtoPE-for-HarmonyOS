/** 帮助手册章节 */
export class HelpManualSection {
  id: string = '';
  title: string = '';
  content: string = '';
  children: HelpManualSection[] = [];
}

function buildHelpManualSections(): HelpManualSection[] {
  const sections: HelpManualSection[] = [];

  const intro = new HelpManualSection();
  intro.id = 'intro';
  intro.title = 'ProtoPE 简介';
  intro.content =
    'ProtoPE 是 AI 驱动的 HTML/CSS/JS 原型设计工具。支持创建项目、AI 对话生成页面、预览、需求管理、导出与模板复用。';
  sections.push(intro);

  const packages = new HelpManualSection();
  packages.id = 'packages';
  packages.title = '项目包类型';
  packages.content =
    '.protope：可编辑项目包。\n.protopep：只读预览包。\n.protopet：模板包，可加入模板库后基于模板创建新项目。';
  sections.push(packages);

  const create = new HelpManualSection();
  create.id = 'create';
  create.title = '创建与打开';
  create.content =
    '首页可创建空白项目、从模板库创建、打开 .protope/.protopep/.protopet 包。最近项目列表可快速恢复工作。';
  sections.push(create);

  const ai = new HelpManualSection();
  ai.id = 'ai-chat';
  ai.title = 'AI 对话';
  ai.content =
    '在工作区「创建」Tab 右侧对话面板输入需求。复杂请求会先展示计划确认气泡，确认后再生成代码。首次写盘会弹出写入权限确认。';
  sections.push(ai);

  const template = new HelpManualSection();
  template.id = 'templates';
  template.title = '模板库';
  template.content =
    '设置 → 模板：添加 .protopet 到本机模板库。首页模板卡片可基于模板创建项目，模板 styleSummary 会注入 AI 提示词以保持风格一致。';
  sections.push(template);

  const expert = new HelpManualSection();
  expert.id = 'expert';
  expert.title = '专家对话';
  expert.content =
    '首页「专家对话」进入独立咨询模式，不写项目文件。输入 @ 可选择专家角色；可选开启联网搜索。';
  sections.push(expert);

  const exportSec = new HelpManualSection();
  exportSec.id = 'export';
  exportSec.title = '导出';
  exportSec.content =
    '工作区标题栏「导出」支持 .protopep 预览包、.protopet 模板包、HTML ZIP 静态站点。预览模式下不可保存与导出。';
  sections.push(exportSec);

  const shortcuts = new HelpManualSection();
  shortcuts.id = 'shortcuts';
  shortcuts.title = '快捷键';
  shortcuts.content =
    '设置 → 快捷键可查看常用绑定：Ctrl+S 保存、Ctrl+Enter 发送、F1 帮助、Ctrl+Shift+P 切换预览模式（2in1 键盘场景）。';
  sections.push(shortcuts);

  return sections;
}

export const HELP_MANUAL_SECTIONS: HelpManualSection[] = buildHelpManualSections();

function flattenHelpManualSections(sections: HelpManualSection[]): HelpManualSection[] {
  const result: HelpManualSection[] = [];
  for (let i = 0; i < sections.length; i++) {
    result.push(sections[i]);
    if (sections[i].children.length > 0) {
      const nested = flattenHelpManualSections(sections[i].children);
      for (let j = 0; j < nested.length; j++) {
        result.push(nested[j]);
      }
    }
  }
  return result;
}

export function searchHelpManualSections(query: string): HelpManualSection[] {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return HELP_MANUAL_SECTIONS;
  }
  const flat = flattenHelpManualSections(HELP_MANUAL_SECTIONS);
  const matched: HelpManualSection[] = [];
  for (let i = 0; i < flat.length; i++) {
    const section = flat[i];
    if (section.title.toLowerCase().includes(q) || section.content.toLowerCase().includes(q)) {
      matched.push(section);
    }
  }
  return matched;
}

export function findHelpManualSectionById(id: string): HelpManualSection | null {
  for (let i = 0; i < HELP_MANUAL_SECTIONS.length; i++) {
    if (HELP_MANUAL_SECTIONS[i].id === id) {
      return HELP_MANUAL_SECTIONS[i];
    }
    const found = findHelpManualSectionByIdInChildren(HELP_MANUAL_SECTIONS[i].children, id);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

function findHelpManualSectionByIdInChildren(sections: HelpManualSection[], id: string): HelpManualSection | null {
  for (let i = 0; i < sections.length; i++) {
    if (sections[i].id === id) {
      return sections[i];
    }
    const found = findHelpManualSectionByIdInChildren(sections[i].children, id);
    if (found !== null) {
      return found;
    }
  }
  return null;
}
