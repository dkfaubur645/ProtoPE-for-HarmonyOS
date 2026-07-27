import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  EXPERT_CHAT_DIR,
  EXPERT_CONVERSATIONS_FILENAME,
  USER_DATA_DIR
} from '../common/shared/constants';
import {
  ChatSearchSource,
  ExpertChatMessage,
  ExpertConversation,
  PersistedExpertConversations
} from '../model/ExpertTypes';
import { FileService } from './FileService';

const TAG: string = 'ExpertChatService';
const DOMAIN: number = 0x0000;
const HISTORY_VERSION: number = 1;

class ChatSearchSourceRecord {
  title: string = '';
  url: string = '';
  snippet: string = '';
}

class ChatStepInfoRecord {
  label: string = '';
  detail: string = '';
  status: string = 'running';
  resultCount: number = 0;
  detailVisible: boolean = true;
}

class ExpertChatMessageRecord {
  id: string = '';
  role: string = 'user';
  kind: string = 'message';
  content: string = '';
  timestamp: number = 0;
  isStreaming: boolean = false;
  searchSources?: ChatSearchSourceRecord[] = undefined;
  stepInfo?: ChatStepInfoRecord = undefined;
}

class ExpertConversationRecord {
  id: string = '';
  title: string = '';
  expertId: string = '';
  pinned: boolean = false;
  pinnedAt: number = 0;
  createdAt: number = 0;
  updatedAt: number = 0;
  messages: ExpertChatMessageRecord[] = [];
}

class PersistedExpertConversationsRecord {
  version: number = 1;
  conversations: ExpertConversationRecord[] = [];
}

/** 专家对话持久化，对齐 spec §9.5 */
export class ExpertChatService {
  private static conversationsPath(): string {
    return FileService.joinPath(
      FileService.getFilesDir(),
      USER_DATA_DIR,
      EXPERT_CHAT_DIR,
      EXPERT_CONVERSATIONS_FILENAME
    );
  }

  static async loadConversations(): Promise<PersistedExpertConversations> {
    const path = ExpertChatService.conversationsPath();
    if (!await FileService.exists(path)) {
      return ExpertChatService.emptyStore();
    }
    try {
      const raw = await FileService.readText(path);
      const obj: ESObject = JSON.parse(raw) as ESObject;
      const version = obj['version'] as number;
      const conversationsValue: Object | undefined = obj['conversations'] as Object | undefined;
      if (conversationsValue === undefined || conversationsValue === null) {
        return ExpertChatService.emptyStore();
      }
      const conversationsJson = JSON.stringify(conversationsValue);
      const items: ESObject[] = JSON.parse(conversationsJson) as ESObject[];
      const result = new PersistedExpertConversations();
      result.version = version > 0 ? version : HISTORY_VERSION;
      for (let i = 0; i < items.length; i++) {
        result.conversations.push(ExpertChatService.parseConversation(items[i]));
      }
      return result;
    } catch (error) {
      hilog.warn(DOMAIN, TAG, 'loadConversations failed, return empty');
      return ExpertChatService.emptyStore();
    }
  }

  static async saveConversations(data: PersistedExpertConversations): Promise<void> {
    const dir = FileService.joinPath(FileService.getFilesDir(), USER_DATA_DIR, EXPERT_CHAT_DIR);
    await FileService.mkdir(dir, true);
    const record = new PersistedExpertConversationsRecord();
    record.version = HISTORY_VERSION;
    for (let i = 0; i < data.conversations.length; i++) {
      record.conversations.push(ExpertChatService.toConversationRecord(data.conversations[i]));
    }
    await FileService.writeText(ExpertChatService.conversationsPath(), JSON.stringify(record));
  }

  private static emptyStore(): PersistedExpertConversations {
    const store = new PersistedExpertConversations();
    store.version = HISTORY_VERSION;
    return store;
  }

  private static parseConversation(obj: ESObject): ExpertConversation {
    const conversation = new ExpertConversation();
    conversation.id = (obj['id'] as string) ?? '';
    conversation.title = (obj['title'] as string) ?? '';
    const expertId = obj['expertId'] as string;
    conversation.expertId = expertId !== undefined && expertId !== null ? expertId : '';
    conversation.pinned = (obj['pinned'] as boolean) ?? false;
    conversation.pinnedAt = (obj['pinnedAt'] as number) ?? 0;
    conversation.createdAt = (obj['createdAt'] as number) ?? Date.now();
    conversation.updatedAt = (obj['updatedAt'] as number) ?? conversation.createdAt;
    const messagesValue: Object | undefined = obj['messages'] as Object | undefined;
    if (messagesValue !== undefined && messagesValue !== null) {
      const messagesJson = JSON.stringify(messagesValue);
      const items: ESObject[] = JSON.parse(messagesJson) as ESObject[];
      for (let i = 0; i < items.length; i++) {
        conversation.messages.push(ExpertChatService.parseMessage(items[i]));
      }
    }
    return conversation;
  }

  private static parseMessage(obj: ESObject): ExpertChatMessage {
    const message = new ExpertChatMessage(
      (obj['id'] as string) ?? '',
      (obj['role'] as string) === 'assistant' ? 'assistant' : 'user',
      (obj['content'] as string) ?? ''
    );
    const kind = obj['kind'] as string;
    if (kind === 'step' || kind === 'thinking' || kind === 'message') {
      message.kind = kind;
    }
    message.timestamp = (obj['timestamp'] as number) ?? message.timestamp;
    message.isStreaming = false;
    const sourcesValue: Object | undefined = obj['searchSources'] as Object | undefined;
    if (sourcesValue !== undefined && sourcesValue !== null) {
      const sourcesJson = JSON.stringify(sourcesValue);
      const items: ESObject[] = JSON.parse(sourcesJson) as ESObject[];
      for (let i = 0; i < items.length; i++) {
        const src = new ChatSearchSource();
        src.title = (items[i]['title'] as string) ?? '';
        src.url = (items[i]['url'] as string) ?? '';
        src.snippet = (items[i]['snippet'] as string) ?? '';
        message.searchSources.push(src);
      }
    }
    const stepValue: Object | undefined = obj['stepInfo'] as Object | undefined;
    if (stepValue !== undefined && stepValue !== null && message.kind === 'step') {
      const stepObj: ESObject = stepValue as ESObject;
      message.stepInfo.label = (stepObj['label'] as string) ?? '';
      message.stepInfo.detail = (stepObj['detail'] as string) ?? '';
      const status = stepObj['status'] as string;
      if (status === 'completed' || status === 'failed' || status === 'running') {
        message.stepInfo.status = status;
      }
      const resultCount = stepObj['resultCount'] as number;
      if (resultCount !== undefined && resultCount !== null && resultCount >= 0) {
        message.stepInfo.resultCount = resultCount;
      }
      const detailVisible = stepObj['detailVisible'] as boolean;
      if (detailVisible !== undefined && detailVisible !== null) {
        message.stepInfo.detailVisible = detailVisible;
      }
    }
    return message;
  }

  private static toConversationRecord(conversation: ExpertConversation): ExpertConversationRecord {
    const record = new ExpertConversationRecord();
    record.id = conversation.id;
    record.title = conversation.title;
    record.expertId = conversation.expertId;
    record.pinned = conversation.pinned;
    record.pinnedAt = conversation.pinnedAt;
    record.createdAt = conversation.createdAt;
    record.updatedAt = conversation.updatedAt;
    for (let i = 0; i < conversation.messages.length; i++) {
      record.messages.push(ExpertChatService.toMessageRecord(conversation.messages[i]));
    }
    return record;
  }

  private static toMessageRecord(message: ExpertChatMessage): ExpertChatMessageRecord {
    const record = new ExpertChatMessageRecord();
    record.id = message.id;
    record.role = message.role;
    record.kind = message.kind;
    record.content = message.content;
    record.timestamp = message.timestamp;
    record.isStreaming = false;
    if (message.searchSources.length > 0) {
      record.searchSources = [];
      for (let i = 0; i < message.searchSources.length; i++) {
        const src = new ChatSearchSourceRecord();
        src.title = message.searchSources[i].title;
        src.url = message.searchSources[i].url;
        src.snippet = message.searchSources[i].snippet;
        record.searchSources.push(src);
      }
    }
    if (message.kind === 'step') {
      const step = new ChatStepInfoRecord();
      step.label = message.stepInfo.label;
      step.detail = message.stepInfo.detail;
      step.status = message.stepInfo.status;
      step.resultCount = message.stepInfo.resultCount;
      step.detailVisible = message.stepInfo.detailVisible;
      record.stepInfo = step;
    }
    return record;
  }
}
