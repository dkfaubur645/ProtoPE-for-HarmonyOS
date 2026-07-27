import { ChatBubbleKind, ChatRole, ChatStepInfo } from './ChatTypes';

/** 联网搜索引用条目 */
export class ChatSearchSource {
  title: string = '';
  url: string = '';
  snippet: string = '';
}

/** 专家 Profile（可选角色） */
export class ExpertProfile {
  id: string = '';
  name: string = '';
  prompt: string = '';
  createdAt: number = 0;
  updatedAt: number = 0;
}

/** 专家对话单条消息 */
@Observed
export class ExpertChatMessage {
  id: string = '';
  role: ChatRole = 'user';
  kind: ChatBubbleKind = 'message';
  content: string = '';
  timestamp: number = 0;
  isStreaming: boolean = false;
  searchSources: ChatSearchSource[] = [];
  stepInfo: ChatStepInfo = new ChatStepInfo();

  constructor(id: string, role: ChatRole, content: string) {
    this.id = id;
    this.role = role;
    this.content = content;
    this.timestamp = Date.now();
  }
}

/** 专家会话 */
@Observed
export class ExpertConversation {
  id: string = '';
  title: string = '';
  expertId: string = '';
  pinned: boolean = false;
  pinnedAt: number = 0;
  createdAt: number = 0;
  updatedAt: number = 0;
  messages: ExpertChatMessage[] = [];
}

/** conversations.json 根结构 */
export class PersistedExpertConversations {
  version: number = 1;
  conversations: ExpertConversation[] = [];
}

/** 专家对话 UI 状态 */
@Observed
export class ExpertChatUiState {
  conversations: ExpertConversation[] = [];
  activeConversationId: string = '';
  messages: ExpertChatMessage[] = [];
  experts: ExpertProfile[] = [];
  selectedExpertId: string = '';
  inputDraft: string = '';
  isStreaming: boolean = false;
  webSearchEnabled: boolean = false;
  sidebarVisible: boolean = true;
  revision: number = 0;
  /** 流式阶段专用刷新计数，避免递增 revision 导致输入区闪烁 */
  streamRevision: number = 0;
}
