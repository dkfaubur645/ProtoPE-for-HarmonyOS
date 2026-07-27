import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import {
  CHAT_HISTORY_FILENAME,
  DEFAULT_CHAT_HISTORY_JSON,
  PROTOPE_INTERNAL_DIR
} from '../common/shared/constants';
import {
  ChatMessage,
  ChatRole,
  ChatBubbleKind,
  ClarifyQuestionItem,
  ClarifyOptionItem
} from '../model/ChatTypes';
import { FileService } from './FileService';

const TAG: string = 'ChatHistoryService';
const DOMAIN: number = 0x0000;

class ChatMessageRecord {
  id: string = '';
  role: string = 'user';
  content: string = '';
  thinkingContent: string = '';
  kind: string = 'message';
  stepLabel: string = '';
  stepDetail: string = '';
  stepStatus: string = 'running';
  planRequirements: string[] = [];
  clarifyQuestions: ClarifyQuestionItem[] = [];
  clarifyStatus: string = 'pending';
  clarifyCurrentIndex: number = 0;
  originalUserMessage: string = '';
  timestamp: number = 0;
}

class ChatHistoryPayload {
  messages: ChatMessageRecord[] = [];
}

/** .protope/chat-history.json 读写 */
export class ChatHistoryService {
  private static historyPath(projectRoot: string): string {
    return FileService.joinPath(projectRoot, PROTOPE_INTERNAL_DIR, CHAT_HISTORY_FILENAME);
  }

  static async load(projectRoot: string): Promise<ChatMessage[]> {
    try {
      const path = ChatHistoryService.historyPath(projectRoot);
      const exists = await FileService.exists(path);
      if (!exists) {
        return [];
      }
      const raw = await FileService.readText(path);
      return ChatHistoryService.parseHistory(raw);
    } catch (error) {
      const err = error as BusinessError;
      hilog.warn(DOMAIN, TAG, 'load chat history failed: %{public}d', err.code);
      return [];
    }
  }

  private static parseHistory(raw: string): ChatMessage[] {
    const messages: ChatMessage[] = [];
    const root: ESObject = JSON.parse(raw) as ESObject;
    const messagesField: ESObject = root['messages'] as ESObject;
    if (messagesField === undefined || messagesField === null) {
      return messages;
    }
    const messagesJson: string = JSON.stringify(messagesField);
    const items: ESObject[] = JSON.parse(messagesJson) as ESObject[];
    for (let i = 0; i < items.length; i++) {
      messages.push(recordToMessage(items[i]));
    }
    return messages;
  }

  static async save(projectRoot: string, messages: ChatMessage[]): Promise<void> {
    const payload = new ChatHistoryPayload();
    for (let i = 0; i < messages.length; i++) {
      payload.messages.push(messageToRecord(messages[i]));
    }
    const path = ChatHistoryService.historyPath(projectRoot);
    await FileService.writeText(path, JSON.stringify(payload));
  }

  static async ensureDefault(projectRoot: string): Promise<void> {
    const path = ChatHistoryService.historyPath(projectRoot);
    const exists = await FileService.exists(path);
    if (!exists) {
      await FileService.writeText(path, DEFAULT_CHAT_HISTORY_JSON);
    }
  }
}

function messageToRecord(msg: ChatMessage): ChatMessageRecord {
  const r = new ChatMessageRecord();
  r.id = msg.id;
  r.role = msg.role;
  r.content = msg.content;
  r.thinkingContent = msg.thinkingContent;
  r.kind = msg.kind;
  if (msg.kind === 'step') {
    r.stepLabel = msg.stepInfo.label;
    r.stepDetail = msg.stepInfo.detail;
    r.stepStatus = msg.stepInfo.status;
  }
  r.planRequirements = msg.planRequirements.slice();
  r.clarifyQuestions = msg.clarifyQuestions.slice();
  r.clarifyStatus = msg.clarifyStatus;
  r.clarifyCurrentIndex = msg.clarifyCurrentIndex;
  r.originalUserMessage = msg.originalUserMessage;
  r.timestamp = msg.timestamp;
  return r;
}

function recordToMessage(item: ESObject): ChatMessage {
  const roleRaw: string = item['role'] as string;
  let role: ChatRole = 'assistant';
  if (roleRaw === 'user' || roleRaw === 'assistant' || roleRaw === 'system') {
    role = roleRaw;
  }
  const idVal: string = item['id'] as string;
  const contentVal: string = item['content'] as string;
  const msg = new ChatMessage(
    idVal.length > 0 ? idVal : `msg-${Date.now()}`,
    role,
    contentVal.length > 0 ? contentVal : ''
  );
  const thinkingVal: string = item['thinkingContent'] as string;
  msg.thinkingContent = thinkingVal.length > 0 ? thinkingVal : '';
  const kindVal: string = item['kind'] as string;
  if (kindVal === 'thinking' || kindVal === 'step' || kindVal === 'tasks' ||
    kindVal === 'plan-confirm' || kindVal === 'clarify-confirm') {
    msg.kind = kindVal as ChatBubbleKind;
  }
  if (msg.kind === 'step') {
    const stepLabel: string = item['stepLabel'] as string;
    const stepDetail: string = item['stepDetail'] as string;
    const stepStatus: string = item['stepStatus'] as string;
    msg.stepInfo.label = stepLabel.length > 0 ? stepLabel : '';
    msg.stepInfo.detail = stepDetail.length > 0 ? stepDetail : '';
    if (stepStatus === 'running' || stepStatus === 'completed' || stepStatus === 'failed') {
      msg.stepInfo.status = stepStatus;
    }
  }
  const originalVal: string = item['originalUserMessage'] as string;
  msg.originalUserMessage = originalVal !== undefined && originalVal !== null ? originalVal : '';
  const statusVal: string = item['clarifyStatus'] as string;
  if (statusVal === 'pending' || statusVal === 'confirmed' || statusVal === 'cancelled') {
    msg.clarifyStatus = statusVal;
  }
  const currentIndex: number = item['clarifyCurrentIndex'] as number;
  msg.clarifyCurrentIndex = currentIndex >= 0 ? currentIndex : 0;
  msg.clarifyQuestions = parseClarifyQuestions(item['clarifyQuestions'] as ESObject);
  const tsVal: number = item['timestamp'] as number;
  msg.timestamp = tsVal > 0 ? tsVal : Date.now();
  return msg;
}

function parseClarifyQuestions(raw: ESObject): ClarifyQuestionItem[] {
  const questions: ClarifyQuestionItem[] = [];
  if (raw === undefined || raw === null) {
    return questions;
  }
  try {
    const rawJson = JSON.stringify(raw);
    const items: ESObject[] = JSON.parse(rawJson) as ESObject[];
    for (let i = 0; i < items.length; i++) {
      const q = new ClarifyQuestionItem();
      q.id = stringField(items[i], 'id');
      q.title = stringField(items[i], 'title');
      q.selectedOptionId = stringField(items[i], 'selectedOptionId');
      q.customAnswer = stringField(items[i], 'customAnswer');
      q.options = parseClarifyOptions(items[i]['options'] as ESObject);
      if (q.title.length > 0 && q.options.length > 0) {
        questions.push(q);
      }
    }
  } catch (_error) {
    return questions;
  }
  return questions;
}

function parseClarifyOptions(raw: ESObject): ClarifyOptionItem[] {
  const options: ClarifyOptionItem[] = [];
  if (raw === undefined || raw === null) {
    return options;
  }
  const rawJson = JSON.stringify(raw);
  const items: ESObject[] = JSON.parse(rawJson) as ESObject[];
  for (let i = 0; i < items.length; i++) {
    const option = new ClarifyOptionItem();
    option.id = stringField(items[i], 'id');
    option.label = stringField(items[i], 'label');
    option.recommended = boolField(items[i], 'recommended');
    option.custom = boolField(items[i], 'custom');
    if (option.label.length > 0) {
      options.push(option);
    }
  }
  return options;
}

function stringField(item: ESObject, key: string): string {
  const value: string = item[key] as string;
  return value !== undefined && value !== null ? value : '';
}

function boolField(item: ESObject, key: string): boolean {
  const value: boolean = item[key] as boolean;
  return value === true;
}
