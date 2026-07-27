import { util } from '@kit.ArkTS';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';
import {
  assembleExpertLLMMessages,
  buildExpertSystemPrompt,
  LLMHistoryItem
} from '../common/shared/ai/expertPrompts';
import { buildConversationTitle } from '../common/shared/expert/conversationText';
import {
  formatSearchContextForLLM,
  formatSearchSourcesDetail,
  getSearchCollapsedLabel,
  getSearchStepLabel
} from '../common/shared/webSearch/formatSearchContext';
import { stripWebSearchArtifacts } from '../common/shared/webSearch/sanitizeWebSearchArtifacts';
import { findProviderPreset } from '../common/shared/aiProviderPresets';
import {
  ExpertChatMessage,
  ExpertChatUiState,
  ExpertConversation,
  ExpertProfile,
  ChatSearchSource,
  PersistedExpertConversations
} from '../model/ExpertTypes';
import { LLMMessage } from '../model/ChatTypes';
import { WebSearchRequest } from '../model/WebSearchTypes';
import { AIConfigStore } from '../service/AIConfigStore';
import { AIService } from '../service/AIService';
import { ExpertChatService } from '../service/ExpertChatService';
import { ExpertConfigService } from '../service/ExpertConfigService';
import { WebSearchConfigService } from '../service/WebSearchConfigService';
import { WebSearchService } from '../service/WebSearchService';

const TAG: string = 'ExpertChatViewModel';
const DOMAIN: number = 0x0000;

/** 专家对话编排：独立咨询模式，不写项目文件 */
export class ExpertChatViewModel {
  private static instance: ExpertChatViewModel | null = null;

  readonly uiState: ExpertChatUiState = new ExpertChatUiState();
  private conversations: ExpertConversation[] = [];
  private streamingAssistantId: string = '';
  private uiListeners: Array<() => void> = [];
  private persistTimer: number = -1;
  private streamBumpTimer: number = -1;
  private streamBumpPending: boolean = false;

  static getInstance(): ExpertChatViewModel {
    if (ExpertChatViewModel.instance === null) {
      ExpertChatViewModel.instance = new ExpertChatViewModel();
    }
    return ExpertChatViewModel.instance;
  }

  async start(): Promise<void> {
    const store = await ExpertChatService.loadConversations();
    this.conversations = ExpertChatViewModel.sortConversations(store.conversations);
    this.uiState.experts = await ExpertConfigService.loadExperts();
    this.uiState.conversations = this.conversations.slice();
    if (this.conversations.length > 0 && this.uiState.activeConversationId.length === 0) {
      this.uiState.activeConversationId = this.conversations[0].id;
    }
    this.syncActiveConversation();
    this.bumpRevision();
  }

  stop(): void {
    AIService.abort();
    this.clearUiListeners();
    this.clearStreamBumpTimer();
    if (this.persistTimer >= 0) {
      clearTimeout(this.persistTimer);
      this.persistTimer = -1;
    }
  }

  onUiChanged(listener: () => void): void {
    this.uiListeners.push(listener);
  }

  clearUiListeners(): void {
    this.uiListeners = [];
  }

  setInputDraft(value: string): void {
    this.uiState.inputDraft = value;
  }

  setWebSearchEnabled(enabled: boolean): void {
    this.uiState.webSearchEnabled = enabled;
    this.bumpRevision();
  }

  setSelectedExpertId(expertId: string): void {
    this.uiState.selectedExpertId = expertId;
    const conversation = this.getActiveConversation();
    if (conversation !== null) {
      conversation.expertId = expertId;
      conversation.updatedAt = Date.now();
      this.schedulePersist();
    }
    this.bumpRevision();
  }

  toggleSidebar(): void {
    this.uiState.sidebarVisible = !this.uiState.sidebarVisible;
    this.bumpRevision();
  }

  createConversation(): void {
    const conversation = new ExpertConversation();
    conversation.id = util.generateRandomUUID(true);
    conversation.title = '新对话';
    conversation.expertId = this.uiState.selectedExpertId;
    conversation.createdAt = Date.now();
    conversation.updatedAt = conversation.createdAt;
    this.conversations = ExpertChatViewModel.sortConversations([conversation, ...this.conversations]);
    this.uiState.activeConversationId = conversation.id;
    this.uiState.conversations = this.conversations.slice();
    this.syncActiveConversation();
    this.schedulePersist();
    this.bumpRevision();
  }

  selectConversation(conversationId: string): void {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，请稍候');
    }
    this.uiState.activeConversationId = conversationId;
    const conversation = this.getActiveConversation();
    if (conversation !== null) {
      this.uiState.selectedExpertId = conversation.expertId;
    }
    this.syncActiveConversation();
    this.bumpRevision();
  }

  deleteMessage(messageId: string): void {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，无法删除');
    }
    const conversation = this.getActiveConversation();
    if (conversation === null) {
      return;
    }
    let deleteStart: number = -1;
    let deleteEnd: number = -1;
    for (let i = 0; i < conversation.messages.length; i++) {
      if (conversation.messages[i].id !== messageId) {
        continue;
      }
      deleteEnd = i;
      const target = conversation.messages[i];
      if (target.role === 'assistant' && target.kind === 'message') {
        deleteStart = i;
        for (let j = i - 1; j >= 0; j--) {
          const prev = conversation.messages[j];
          if (prev.kind === 'step') {
            deleteStart = j;
            continue;
          }
          if (prev.role === 'user' && prev.kind === 'message') {
            deleteStart = j;
            break;
          }
          break;
        }
      } else {
        deleteStart = i;
      }
      break;
    }
    if (deleteEnd < 0 || deleteStart < 0) {
      return;
    }
    const next: ExpertChatMessage[] = [];
    for (let i = 0; i < conversation.messages.length; i++) {
      if (i < deleteStart || i > deleteEnd) {
        next.push(conversation.messages[i]);
      }
    }
    conversation.messages = next;
    conversation.updatedAt = Date.now();
    this.syncActiveConversation();
    this.schedulePersist();
    this.bumpRevision();
  }

  deleteConversation(conversationId: string): void {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，无法删除');
    }
    const next: ExpertConversation[] = [];
    for (let i = 0; i < this.conversations.length; i++) {
      if (this.conversations[i].id !== conversationId) {
        next.push(this.conversations[i]);
      }
    }
    this.conversations = next;
    if (this.uiState.activeConversationId === conversationId) {
      this.uiState.activeConversationId = this.conversations.length > 0 ? this.conversations[0].id : '';
    }
    this.uiState.conversations = this.conversations.slice();
    this.syncActiveConversation();
    this.schedulePersist();
    this.bumpRevision();
  }

  togglePinConversation(conversationId: string): void {
    for (let i = 0; i < this.conversations.length; i++) {
      if (this.conversations[i].id === conversationId) {
        this.conversations[i].pinned = !this.conversations[i].pinned;
        this.conversations[i].pinnedAt = this.conversations[i].pinned ? Date.now() : 0;
        this.conversations[i].updatedAt = Date.now();
        break;
      }
    }
    this.conversations = ExpertChatViewModel.sortConversations(this.conversations);
    this.uiState.conversations = this.conversations.slice();
    this.schedulePersist();
    this.bumpRevision();
  }

  abortStream(): void {
    if (!this.uiState.isStreaming) {
      return;
    }
    AIService.abort();
    this.finishStreamingAssistant('（已停止生成）');
    this.uiState.isStreaming = false;
    this.streamingAssistantId = '';
    this.schedulePersist();
    this.flushStreamUiBump();
  }

  toggleStepDetailExpanded(messageId: string): void {
    const conversation = this.getActiveConversation();
    if (conversation === null) {
      return;
    }
    for (let i = 0; i < conversation.messages.length; i++) {
      const message = conversation.messages[i];
      if (message.id === messageId && message.kind === 'step') {
        message.stepInfo.detailVisible = !message.stepInfo.detailVisible;
        if (!message.stepInfo.detailVisible && message.stepInfo.resultCount > 0) {
          message.stepInfo.label = getSearchCollapsedLabel(message.stepInfo.resultCount);
        } else if (message.stepInfo.resultCount > 0) {
          message.stepInfo.label = getSearchStepLabel(message.stepInfo.resultCount);
        }
        conversation.updatedAt = Date.now();
        this.syncActiveConversation();
        this.bumpRevision();
        break;
      }
    }
  }

  async reloadExperts(): Promise<void> {
    this.uiState.experts = await ExpertConfigService.loadExperts();
    this.bumpRevision();
  }

  async reloadConversations(): Promise<void> {
    const store = await ExpertChatService.loadConversations();
    this.conversations = ExpertChatViewModel.sortConversations(store.conversations);
    if (this.conversations.length > 0) {
      const stillActive = ExpertChatViewModel.findConversationById(
        this.conversations,
        this.uiState.activeConversationId
      ) !== null;
      if (!stillActive) {
        this.uiState.activeConversationId = this.conversations[0].id;
      }
    } else {
      this.uiState.activeConversationId = '';
    }
    this.syncActiveConversation();
    this.bumpRevision();
  }

  async sendMessage(text: string): Promise<void> {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，请先停止');
    }
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      throw new Error('请输入消息');
    }

    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();
    const preset = findProviderPreset(config.providerId);
    const requiresKey = preset !== null ? preset.requiresApiKey : true;
    if (requiresKey && apiKey.length === 0) {
      throw new Error('请先在设置中填写并保存 API Key');
    }
    if (config.modelId.length === 0) {
      throw new Error('请先在设置中配置模型');
    }
    if (AIService.normalizeBaseUrl(config.baseUrl).length === 0) {
      throw new Error('请先在设置中配置 Base URL');
    }

    if (this.uiState.webSearchEnabled && !await WebSearchConfigService.isConfigured()) {
      throw new Error('请先在设置中配置联网搜索 API Key');
    }

    let conversation = this.getActiveConversation();
    if (conversation === null) {
      this.createConversation();
      conversation = this.getActiveConversation();
    }
    if (conversation === null) {
      throw new Error('无法创建会话');
    }

    if (conversation.title === '新对话' || conversation.title.length === 0) {
      conversation.title = buildConversationTitle(trimmed);
    }
    conversation.expertId = ExpertChatViewModel.resolveExpertIdForMessage(trimmed, this.uiState.experts);
    conversation.updatedAt = Date.now();

    const userMsg = new ExpertChatMessage(`user-${Date.now()}`, 'user', trimmed);
    conversation.messages.push(userMsg);
    this.uiState.inputDraft = '';
    this.syncActiveConversation();
    this.bumpRevision();

    let finalUserMessage = trimmed;

    if (this.uiState.webSearchEnabled) {
      const stepMsg = new ExpertChatMessage(`step-${Date.now()}`, 'assistant', '');
      stepMsg.kind = 'step';
      stepMsg.stepInfo.label = '正在联网搜索…';
      stepMsg.stepInfo.detail = '';
      stepMsg.stepInfo.status = 'running';
      conversation.messages.push(stepMsg);
      this.syncActiveConversation();
      this.bumpRevision();

      try {
        const searchConfig = await WebSearchConfigService.loadConfig();
        const searchApiKey = await WebSearchConfigService.loadApiKey();
        const request = new WebSearchRequest();
        request.provider = searchConfig.provider;
        request.apiKey = searchApiKey;
        request.query = trimmed;
        request.count = searchConfig.resultCount;
        const results = await WebSearchService.search(request);
        stepMsg.stepInfo.resultCount = results.length;
        stepMsg.stepInfo.label = getSearchStepLabel(results.length);
        stepMsg.stepInfo.detail = formatSearchSourcesDetail(results);
        stepMsg.stepInfo.status = 'completed';
        stepMsg.stepInfo.detailVisible = true;
        finalUserMessage = formatSearchContextForLLM(trimmed, results);
      } catch (error) {
        const message = error instanceof Error ? error.message : '联网搜索失败';
        stepMsg.stepInfo.label = getSearchStepLabel(0, true);
        stepMsg.stepInfo.detail = message;
        stepMsg.stepInfo.status = 'failed';
      }
      this.syncActiveConversation();
      this.bumpRevision();
    }

    const assistantMsg = new ExpertChatMessage(`asst-${Date.now()}`, 'assistant', '');
    assistantMsg.isStreaming = true;
    conversation.messages.push(assistantMsg);
    this.streamingAssistantId = assistantMsg.id;
    this.uiState.isStreaming = true;
    this.syncActiveConversation();
    this.bumpRevision();

    const expert = ExpertConfigService.findExpertById(this.uiState.experts, conversation.expertId);
    const systemPrompt = buildExpertSystemPrompt(expert);
    const history = ExpertChatViewModel.buildHistory(conversation, assistantMsg.id);
    const llmPayload = assembleExpertLLMMessages(systemPrompt, history, finalUserMessage);
    const llmMessages: LLMMessage[] = [];
    for (let i = 0; i < llmPayload.length; i++) {
      llmMessages.push(new LLMMessage(llmPayload[i].role, llmPayload[i].content));
    }

    AIService.startChat(config, apiKey, llmMessages, {
      onChunk: (chunk) => {
        this.handleStreamChunk(chunk.contentDelta);
      },
      onEnd: (fullText: string) => {
        this.handleStreamEnd(fullText).catch((error: Error) => {
          hilog.error(DOMAIN, TAG, 'handleStreamEnd failed: %{public}s', error.message);
          this.handleStreamError(error.message.length > 0 ? error.message : '流式结束处理失败');
        });
      },
      onError: (message: string) => {
        this.handleStreamError(message);
      }
    });
  }

  private handleStreamChunk(contentDelta: string): void {
    const assistant = this.findStreamingAssistant();
    if (assistant === null || contentDelta.length === 0) {
      return;
    }
    this.collapsePrecedingSearchStep(assistant.id);
    assistant.content += contentDelta;
    this.scheduleStreamUiBump();
  }

  private clearStreamBumpTimer(): void {
    if (this.streamBumpTimer >= 0) {
      clearTimeout(this.streamBumpTimer);
      this.streamBumpTimer = -1;
    }
    this.streamBumpPending = false;
  }

  /** 流式输出时递增 streamRevision 并同步消息，不递增 revision（避免输入区与全页重绘闪烁） */
  private scheduleStreamUiBump(): void {
    this.uiState.streamRevision++;
    this.syncActiveConversation();
    if (this.streamBumpTimer >= 0) {
      this.streamBumpPending = true;
      return;
    }
    this.notifyUiListeners();
    this.streamBumpTimer = setTimeout(() => {
      this.streamBumpTimer = -1;
      if (this.streamBumpPending) {
        this.streamBumpPending = false;
        this.uiState.streamRevision++;
        this.syncActiveConversation();
        this.notifyUiListeners();
      }
    }, 80);
  }

  private flushStreamUiBump(): void {
    this.clearStreamBumpTimer();
    this.syncActiveConversation();
    this.bumpRevision();
  }

  private collapsePrecedingSearchStep(assistantId: string): void {
    const conversation = this.getActiveConversation();
    if (conversation === null) {
      return;
    }
    let assistantIndex = -1;
    for (let i = 0; i < conversation.messages.length; i++) {
      if (conversation.messages[i].id === assistantId) {
        assistantIndex = i;
        break;
      }
    }
    if (assistantIndex <= 0) {
      return;
    }
    for (let j = assistantIndex - 1; j >= 0; j--) {
      const step = conversation.messages[j];
      if (step.kind !== 'step') {
        continue;
      }
      if (step.stepInfo.status === 'completed' && step.stepInfo.detailVisible) {
        step.stepInfo.detailVisible = false;
        if (step.stepInfo.resultCount > 0) {
          step.stepInfo.label = getSearchCollapsedLabel(step.stepInfo.resultCount);
        }
      }
      break;
    }
  }

  private async handleStreamEnd(fullText: string): Promise<void> {
    const assistant = this.findStreamingAssistant();
    if (assistant !== null) {
      assistant.isStreaming = false;
      if (assistant.content.length === 0 && fullText.length > 0) {
        assistant.content = stripWebSearchArtifacts(fullText);
      } else {
        assistant.content = stripWebSearchArtifacts(assistant.content);
      }
      this.collapsePrecedingSearchStep(assistant.id);
    }
    this.streamingAssistantId = '';
    this.uiState.isStreaming = false;
    this.flushStreamUiBump();
    this.schedulePersist();
  }

  private handleStreamError(message: string): void {
    this.finishStreamingAssistant(message);
    this.streamingAssistantId = '';
    this.uiState.isStreaming = false;
    this.schedulePersist();
    this.flushStreamUiBump();
  }

  private finishStreamingAssistant(suffix: string): void {
    const assistant = this.findStreamingAssistant();
    if (assistant !== null) {
      assistant.isStreaming = false;
      if (assistant.content.length === 0) {
        assistant.content = suffix;
      }
    }
  }

  private findStreamingAssistant(): ExpertChatMessage | null {
    const conversation = this.getActiveConversation();
    if (conversation === null || this.streamingAssistantId.length === 0) {
      return null;
    }
    for (let i = conversation.messages.length - 1; i >= 0; i--) {
      if (conversation.messages[i].id === this.streamingAssistantId) {
        return conversation.messages[i];
      }
    }
    return null;
  }

  private getActiveConversation(): ExpertConversation | null {
    if (this.uiState.activeConversationId.length === 0) {
      return null;
    }
    for (let i = 0; i < this.conversations.length; i++) {
      if (this.conversations[i].id === this.uiState.activeConversationId) {
        return this.conversations[i];
      }
    }
    return null;
  }

  private syncActiveConversation(): void {
    this.conversations = ExpertChatViewModel.sortConversations(this.conversations);
    const conversation = this.getActiveConversation();
    if (conversation === null) {
      this.uiState.messages = [];
      this.uiState.conversations = this.conversations.slice();
      return;
    }
    this.uiState.messages = ExpertChatViewModel.cloneMessages(conversation.messages);
    this.uiState.conversations = this.conversations.slice();
  }

  private static cloneMessages(messages: ExpertChatMessage[]): ExpertChatMessage[] {
    const cloned: ExpertChatMessage[] = [];
    for (let i = 0; i < messages.length; i++) {
      cloned.push(ExpertChatViewModel.cloneMessage(messages[i]));
    }
    return cloned;
  }

  private static cloneMessage(message: ExpertChatMessage): ExpertChatMessage {
    const cloned = new ExpertChatMessage(message.id, message.role, message.content);
    cloned.kind = message.kind;
    cloned.timestamp = message.timestamp;
    cloned.isStreaming = message.isStreaming;
    cloned.stepInfo.label = message.stepInfo.label;
    cloned.stepInfo.detail = message.stepInfo.detail;
    cloned.stepInfo.status = message.stepInfo.status;
    cloned.stepInfo.resultCount = message.stepInfo.resultCount;
    cloned.stepInfo.detailVisible = message.stepInfo.detailVisible;
    for (let i = 0; i < message.searchSources.length; i++) {
      const src = new ChatSearchSource();
      src.title = message.searchSources[i].title;
      src.url = message.searchSources[i].url;
      src.snippet = message.searchSources[i].snippet;
      cloned.searchSources.push(src);
    }
    return cloned;
  }

  private static findConversationById(
    conversations: ExpertConversation[],
    conversationId: string
  ): ExpertConversation | null {
    if (conversationId.length === 0) {
      return null;
    }
    for (let i = 0; i < conversations.length; i++) {
      if (conversations[i].id === conversationId) {
        return conversations[i];
      }
    }
    return null;
  }

  private static buildHistory(conversation: ExpertConversation, excludeAssistantId: string): LLMHistoryItem[] {
    const history: LLMHistoryItem[] = [];
    for (let i = 0; i < conversation.messages.length; i++) {
      const message = conversation.messages[i];
      if (message.id === excludeAssistantId) {
        continue;
      }
      if (message.kind !== 'message') {
        continue;
      }
      if (message.role !== 'user' && message.role !== 'assistant') {
        continue;
      }
      if (message.content.length === 0) {
        continue;
      }
      const item = new LLMHistoryItem();
      item.role = message.role;
      item.content = message.content;
      history.push(item);
    }
    if (history.length > 0 && history[history.length - 1].role === 'user') {
      history.pop();
    }
    return history;
  }

  private static resolveExpertIdForMessage(text: string, experts: ExpertProfile[]): string {
    const atIndex = text.indexOf('@');
    if (atIndex < 0) {
      return '';
    }
    const rest = text.substring(atIndex + 1);
    let mentionName = '';
    for (let i = 0; i < rest.length; i++) {
      const ch = rest.charAt(i);
      if (ch === ' ' || ch === '\n') {
        break;
      }
      mentionName += ch;
    }
    if (mentionName.length === 0) {
      return '';
    }
    for (let i = 0; i < experts.length; i++) {
      if (experts[i].name === mentionName) {
        return experts[i].id;
      }
    }
    return '';
  }

  private static sortConversations(conversations: ExpertConversation[]): ExpertConversation[] {
    const sorted = conversations.slice();
    sorted.sort((a: ExpertConversation, b: ExpertConversation): number => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      if (a.pinned && b.pinned) {
        return (b.pinnedAt > 0 ? b.pinnedAt : b.updatedAt) - (a.pinnedAt > 0 ? a.pinnedAt : a.updatedAt);
      }
      return b.updatedAt - a.updatedAt;
    });
    return sorted;
  }

  private schedulePersist(): void {
    if (this.persistTimer >= 0) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistTimer = -1;
      this.persistNow().catch((error: Error) => {
        hilog.error(DOMAIN, TAG, 'persist failed: %{public}s', error.message);
      });
    }, 300);
  }

  private async persistNow(): Promise<void> {
    const store = new PersistedExpertConversations();
    store.conversations = this.conversations.slice();
    await ExpertChatService.saveConversations(store);
  }

  private bumpRevision(): void {
    this.uiState.revision++;
    this.notifyUiListeners();
  }

  private notifyUiListeners(): void {
    for (let i = 0; i < this.uiListeners.length; i++) {
      this.uiListeners[i]();
    }
  }
}
