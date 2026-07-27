/** 聊天气泡类型，对齐 spec §11.8 */
export type ChatBubbleKind = 'message' | 'thinking' | 'step' | 'tasks' | 'plan-confirm' | 'clarify-confirm';

export type ChatRole = 'user' | 'assistant' | 'system';

export type ProtopeMode = 'answer' | 'generate' | 'unknown';

/** 写入权限选择（M15） */
export type WritePermissionChoice = 'once' | 'always' | 'deny';

export type FileConflictStrategy = 'overwrite' | 'skip' | 'rename';

/** 步骤气泡状态 */
export type StepStatus = 'running' | 'completed' | 'failed';

/** PlanConfirm 状态 */
export type PlanConfirmStatus = 'pending' | 'confirmed' | 'cancelled';

/** 计划任务条目 */
@Observed
export class PlanConfirmTaskItem {
  id: string = '';
  label: string = '';
  files: string[] = [];
}

@Observed
export class ClarifyOptionItem {
  id: string = '';
  label: string = '';
  recommended: boolean = false;
  custom: boolean = false;
}

@Observed
export class ClarifyQuestionItem {
  id: string = '';
  title: string = '';
  options: ClarifyOptionItem[] = [];
  selectedOptionId: string = '';
  customAnswer: string = '';
}

/** 步骤气泡信息（对齐 Electron ChatMessage.step） */
@Observed
export class ChatStepInfo {
  label: string = '';
  detail: string = '';
  status: StepStatus = 'running';
  /** 联网搜索结果条数（步骤气泡折叠标题用） */
  resultCount: number = 0;
  /** 是否展示步骤详情（联网搜索完成后可折叠） */
  detailVisible: boolean = true;
}

/** 单条对话消息 */
@Observed
export class ChatMessage {
  id: string = '';
  role: ChatRole = 'user';
  content: string = '';
  thinkingContent: string = '';
  timestamp: number = 0;
  isStreaming: boolean = false;
  kind: ChatBubbleKind = 'message';
  stepInfo: ChatStepInfo = new ChatStepInfo();
  planRequirements: string[] = [];
  planTasks: PlanConfirmTaskItem[] = [];
  planStatus: PlanConfirmStatus = 'pending';
  clarifyQuestions: ClarifyQuestionItem[] = [];
  clarifyStatus: PlanConfirmStatus = 'pending';
  clarifyCurrentIndex: number = 0;
  originalUserMessage: string = '';

  constructor(id: string, role: ChatRole, content: string) {
    this.id = id;
    this.role = role;
    this.content = content;
    this.timestamp = Date.now();
  }
}

/** AI 解析出的文件条目 */
export class ParsedFileEntry {
  relativePath: string = '';
  content: string = '';

  constructor(relativePath: string, content: string) {
    this.relativePath = relativePath;
    this.content = content;
  }
}

/** codeParser 输出 */
export class CodeParseResult {
  mode: ProtopeMode = 'unknown';
  files: ParsedFileEntry[] = [];
  displayText: string = '';
}

/** 流式 chunk */
export class AIStreamChunk {
  contentDelta: string = '';
  thinkingDelta: string = '';

  constructor(contentDelta: string, thinkingDelta: string) {
    this.contentDelta = contentDelta;
    this.thinkingDelta = thinkingDelta;
  }
}

/** OpenAI 兼容消息 */
export class LLMMessage {
  role: string = 'user';
  content: string = '';

  constructor(role: string, content: string) {
    this.role = role;
    this.content = content;
  }
}

/** 文件生成结果 */
export class FileApplyResult {
  writtenPaths: string[] = [];
  skippedPaths: string[] = [];
  firstHtmlPath: string = '';
}

/** 聊天 UI 状态 */
@Observed
export class ChatUiState {
  messages: ChatMessage[] = [];
  isStreaming: boolean = false;
  revision: number = 0;
  stepRevision: number = 0;
  pendingWriteFiles: ParsedFileEntry[] = [];
  showWritePermissionDialog: boolean = false;
  isReadOnly: boolean = false;
  inputDraft: string = '';
}
