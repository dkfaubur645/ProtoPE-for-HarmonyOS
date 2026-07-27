import { buildSystemPrompt, buildGenerationPrompt } from '../common/shared/ai/prompts';
import { buildFileContextPrompt } from '../common/shared/ai/fileContextPrompt';
import { ProjectFileEntry, resolveCanonicalProjectFiles } from '../common/shared/ai/projectFiles';
import { shouldIgnoreEntry } from '../common/shared/fileRules';
import { PROTOPE_INTERNAL_DIR, PROTOPE_META_FILENAME } from '../common/shared/constants';
import { ChatMessage, LLMMessage } from '../model/ChatTypes';
import { AppState } from '../viewmodel/AppState';
import { FileService } from './FileService';

const MAX_HISTORY_ROUNDS: number = 30;

/** 组装 OpenAI 兼容 messages（system + 历史 + 当前用户消息） */
export class ContextMemoryService {
  static async buildMessages(
    projectRoot: string,
    projectName: string,
    currentPagePath: string,
    history: ChatMessage[],
    userMessage: string
  ): Promise<LLMMessage[]> {
    const projectFiles = await ContextMemoryService.loadProjectFiles(projectRoot);
    const fileSummary = ContextMemoryService.buildPathSummary(projectFiles);
    const fileContext = buildFileContextPrompt(projectFiles, currentPagePath);
    const styleSummary = AppState.getInstance().templateStyleSummary;
    let systemContent = buildSystemPrompt(projectName, fileSummary, currentPagePath, styleSummary);
    if (fileContext.length > 0) {
      systemContent = `${systemContent}\n\n${fileContext}`;
    }
    const messages: LLMMessage[] = [new LLMMessage('system', systemContent)];

    const trimmed = ContextMemoryService.trimHistory(history, MAX_HISTORY_ROUNDS);
    for (let i = 0; i < trimmed.length; i++) {
      const msg = trimmed[i];
      if (msg.kind === 'thinking' || msg.kind === 'step' || msg.kind === 'tasks' ||
        msg.kind === 'plan-confirm' || msg.kind === 'clarify-confirm') {
        continue;
      }
      if (msg.role === 'user' || msg.role === 'assistant') {
        if (msg.content.length > 0) {
          messages.push(new LLMMessage(msg.role, msg.content));
        }
      }
    }

    const canonical = resolveCanonicalProjectFiles(projectFiles);
    const htmlPages: string[] = [];
    if (canonical !== null) {
      for (let i = 0; i < canonical.paths.length; i++) {
        if (/\.html$/i.test(canonical.paths[i])) {
          htmlPages.push(canonical.paths[i]);
        }
      }
    }
    const generationSuffix = buildGenerationPrompt(
      userMessage,
      htmlPages,
      currentPagePath,
      projectFiles.length > 0
    );
    messages.push(new LLMMessage('user', generationSuffix));
    return messages;
  }

  private static buildPathSummary(projectFiles: ProjectFileEntry[]): string {
    if (projectFiles.length === 0) {
      return '（项目暂无文件）';
    }
    const lines: string[] = [];
    for (let i = 0; i < projectFiles.length && lines.length < 80; i++) {
      lines.push(projectFiles[i].path);
    }
    return lines.join('\n');
  }

  static async loadProjectFiles(projectRoot: string): Promise<ProjectFileEntry[]> {
    const files: ProjectFileEntry[] = [];
    try {
      await ContextMemoryService.collectFileContents(projectRoot, '', files, 40);
    } catch (_e) {
      return files;
    }
    return files;
  }

  private static async collectFileContents(
    absDir: string,
    relPrefix: string,
    files: ProjectFileEntry[],
    limit: number
  ): Promise<void> {
    if (files.length >= limit) {
      return;
    }
    const names = await FileService.listDir(absDir);
    for (let i = 0; i < names.length; i++) {
      if (files.length >= limit) {
        return;
      }
      const name = names[i];
      if (shouldIgnoreEntry(name) || name === PROTOPE_META_FILENAME || name === PROTOPE_INTERNAL_DIR) {
        continue;
      }
      const childAbs = FileService.joinPath(absDir, name);
      const childRel = relPrefix.length === 0 ? name : FileService.joinPath(relPrefix, name);
      const isDir = await FileService.isDirectory(childAbs);
      if (isDir) {
        await ContextMemoryService.collectFileContents(childAbs, childRel, files, limit);
      } else if (/\.(html|css|js)$/i.test(name)) {
        try {
          const content = await FileService.readText(childAbs);
          files.push(new ProjectFileEntry(childRel, content));
        } catch (_error) {
          files.push(new ProjectFileEntry(childRel, ''));
        }
      }
    }
  }

  private static trimHistory(history: ChatMessage[], maxRounds: number): ChatMessage[] {
    const conversational: ChatMessage[] = [];
    for (let i = 0; i < history.length; i++) {
      const msg = history[i];
      if (msg.kind === 'thinking' || msg.kind === 'step' || msg.kind === 'tasks' ||
        msg.kind === 'plan-confirm' || msg.kind === 'clarify-confirm') {
        continue;
      }
      if (msg.role === 'user' || msg.role === 'assistant') {
        conversational.push(msg);
      }
    }
    const maxMessages = maxRounds * 2;
    if (conversational.length <= maxMessages) {
      return conversational;
    }
    return conversational.slice(conversational.length - maxMessages);
  }
}
