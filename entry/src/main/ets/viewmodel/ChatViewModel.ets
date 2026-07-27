import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { PREVIEW_LOCKED_READONLY_MESSAGE } from '../common/shared/projectPermissions';
import { CodeParser } from '../common/shared/ai/codeParser';
import { buildFormatRetryPrompt, buildMissingAssetRetryPrompt, buildQualityFixRetryPrompt } from '../common/shared/ai/prompts';
import { isCoursewareRequest } from '../common/shared/ai/coursewareIntent';
import { normalizeGeneratedToCanonical, resolveCanonicalProjectFiles } from '../common/shared/ai/projectFiles';
import {
  buildFollowUpGenerationInstruction,
  buildPlanOnlyInstruction,
  parsePlanContent,
  shouldRequirePlanConfirmation
} from '../common/shared/ai/planConfirmation';
import {
  buildClarificationOnlyInstruction,
  buildClarifiedGenerationInstruction,
  parseClarificationContent,
  shouldRequireClarification
} from '../common/shared/ai/clarification';
import { findProviderPreset } from '../common/shared/aiProviderPresets';
import {
  collectPrototypeQualityIssues,
  combineHtmlFromFiles,
  detectHtmlStructure,
  findFileContent,
  findSharedStylesheetContent,
  HtmlStructureKind,
  isAdequatePrototypeCss,
  isCustomJsForHtml
} from '../common/shared/generation/assetQuality';
import {
  ChatMessage,
  ChatUiState,
  ClarifyOptionItem,
  ClarifyQuestionItem,
  FileConflictStrategy,
  ParsedFileEntry,
  StepStatus,
  WritePermissionChoice
} from '../model/ChatTypes';
import { AIService } from '../service/AIService';
import { AIConfigStore } from '../service/AIConfigStore';
import { ContextMemoryService } from '../service/ContextMemoryService';
import { ChatHistoryService } from '../service/ChatHistoryService';
import { FileGenerationEngine } from '../service/FileGenerationEngine';
import { WritePermissionService } from '../service/WritePermissionService';
import { PreviewViewModel } from './PreviewViewModel';
import { FileTreeViewModel } from './FileTreeViewModel';
import { extractRequestedPageCount, buildManifestFromFiles, savePageManifest } from '../common/shared/generation/pageManifest';
import { buildStreamContinuationPrompt } from '../common/shared/generation/agentPrompts';
import { mergeParsedFiles, normalizeSharedAssetPaths } from '../common/shared/generation/generationMerge';
import {
  GenerationOrchestratorService,
  OrchestratorPhase,
  OrchestratorStepEvent,
  shouldUseOrchestrator
} from '../service/GenerationOrchestratorService';

const TAG: string = 'ChatViewModel';
const DOMAIN: number = 0x0000;

/** 主对话编排：流式 AI、解析写盘、权限门控、历史持久化 */
export class ChatViewModel {
  private static instance: ChatViewModel | null = null;
  private static readonly STREAM_UI_BUMP_MS: number = 80;

  readonly uiState: ChatUiState = new ChatUiState();
  private projectRoot: string = '';
  private projectName: string = '';
  private streamingAssistantId: string = '';
  private streamingThinkingId: string = '';
  private streamingRawText: string = '';
  private streamingThinkingText: string = '';
  private stepAnalyzeId: string = '';
  private stepGenerateId: string = '';
  private stepReviewId: string = '';
  private stepWriteId: string = '';
  private stepOrchestratorPlanId: string = '';
  private stepOrchestratorStyleId: string = '';
  private stepOrchestratorPagesId: string = '';
  private stepOrchestratorScriptId: string = '';
  private stepOrchestratorReviewId: string = '';
  private stepOrchestratorAssembleId: string = '';
  private isGenerateFlow: boolean = false;
  private generateFlowAnnounced: boolean = false;
  private formatRetryUsed: boolean = false;
  private missingAssetRetryUsed: boolean = false;
  private qualityReviewRetryUsed: boolean = false;
  private truncationRetryUsed: boolean = false;
  private planOnlyRound: boolean = false;
  private clarificationOnlyRound: boolean = false;
  private pendingOriginalUserMessage: string = '';
  private streamUiBumpTimer: number = -1;
  private streamUiBumpPending: boolean = false;
  private uiListeners: Array<() => void> = [];
  private writeListeners: Array<(writtenCount: number) => void> = [];

  static getInstance(): ChatViewModel {
    if (ChatViewModel.instance === null) {
      ChatViewModel.instance = new ChatViewModel();
    }
    return ChatViewModel.instance;
  }

  async start(projectRoot: string, projectName: string, readOnly: boolean = false): Promise<void> {
    this.projectRoot = projectRoot;
    this.projectName = projectName;
    this.uiState.isReadOnly = readOnly;
    await ChatHistoryService.ensureDefault(projectRoot);
    const history = await ChatHistoryService.load(projectRoot);
    this.uiState.messages = history.slice();
    this.uiState.isStreaming = false;
    this.uiState.pendingWriteFiles = [];
    this.uiState.showWritePermissionDialog = false;
    this.bumpRevision();
  }

  stop(): void {
    AIService.abort();
    this.clearUiListeners();
    this.projectRoot = '';
    this.projectName = '';
    this.uiState.messages = [];
    this.uiState.isStreaming = false;
    this.uiState.pendingWriteFiles = [];
    this.uiState.showWritePermissionDialog = false;
    this.uiState.isReadOnly = false;
    this.bumpRevision();
  }

  onUiChanged(listener: () => void): void {
    this.uiListeners.push(listener);
  }

  onFilesWritten(listener: (writtenCount: number) => void): void {
    this.writeListeners.push(listener);
  }

  clearUiListeners(): void {
    this.uiListeners = [];
    this.writeListeners = [];
  }

  setInputDraft(value: string): void {
    this.uiState.inputDraft = value;
  }

  getInputDraft(): string {
    return this.uiState.inputDraft;
  }

  getPendingClarificationMessage(): ChatMessage | null {
    for (let i = this.uiState.messages.length - 1; i >= 0; i--) {
      const msg = this.uiState.messages[i];
      if (msg.kind === 'clarify-confirm' && msg.clarifyStatus === 'pending') {
        return msg;
      }
    }
    return null;
  }

  hasPendingClarification(): boolean {
    return this.getPendingClarificationMessage() !== null;
  }

  async sendMessage(text: string): Promise<void> {
    if (this.uiState.isReadOnly) {
      throw new Error(PREVIEW_LOCKED_READONLY_MESSAGE);
    }
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，请先停止');
    }
    if (this.hasPendingClarification()) {
      throw new Error('请先在追问卡片中完成选择后继续生成');
    }
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      throw new Error('请输入消息');
    }
    if (this.projectRoot.length === 0) {
      throw new Error('项目未打开');
    }

    const userMsg = new ChatMessage(`user-${Date.now()}`, 'user', trimmed);
    const withUser = this.uiState.messages.slice();
    withUser.push(userMsg);
    this.uiState.messages = withUser;
    this.bumpRevision();

    let assistantAdded = false;
    try {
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

      const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
      const needsClarification = shouldRequireClarification(trimmed);
      const needsPlan = !needsClarification && shouldRequirePlanConfirmation(trimmed);
      this.clarificationOnlyRound = needsClarification;
      this.planOnlyRound = needsPlan;
      this.pendingOriginalUserMessage = trimmed;
      if (!needsClarification && !needsPlan && shouldUseOrchestrator(trimmed)) {
        this.isGenerateFlow = true;
        this.generateFlowAnnounced = false;
        this.formatRetryUsed = false;
        this.missingAssetRetryUsed = false;
        this.qualityReviewRetryUsed = false;
        this.truncationRetryUsed = false;
        this.clearStreamUiBumpTimer();
        await this.runOrchestratedGeneration(trimmed, this.uiState.messages.slice(0, this.uiState.messages.length - 1));
        return;
      }

      const assistantMsg = new ChatMessage(`asst-${Date.now()}`, 'assistant', '');
      assistantMsg.isStreaming = true;
      assistantMsg.kind = 'message';
      const withAssistant = this.uiState.messages.slice();
      withAssistant.push(assistantMsg);
      this.uiState.messages = withAssistant;
      this.streamingAssistantId = assistantMsg.id;
      this.streamingThinkingId = '';
      this.streamingRawText = '';
      this.streamingThinkingText = '';
      this.stepAnalyzeId = '';
      this.stepGenerateId = '';
      this.stepReviewId = '';
      this.stepWriteId = '';
      this.isGenerateFlow = false;
      this.generateFlowAnnounced = false;
      this.formatRetryUsed = false;
      this.missingAssetRetryUsed = false;
      this.qualityReviewRetryUsed = false;
      this.truncationRetryUsed = false;
      this.clearStreamUiBumpTimer();
      this.stepAnalyzeId = this.insertStepBeforeAssistant('分析需求', '理解你的请求…', 'running');
      assistantAdded = true;
      this.uiState.isStreaming = true;
      this.bumpRevision();

      let llmUserMessage = trimmed;
      if (needsClarification) {
        llmUserMessage = buildClarificationOnlyInstruction(trimmed);
      } else if (needsPlan) {
        llmUserMessage = buildPlanOnlyInstruction(trimmed);
      }
      const llmMessages = await ContextMemoryService.buildMessages(
        this.projectRoot,
        this.projectName,
        currentPage,
        this.uiState.messages.slice(0, this.uiState.messages.length - 2),
        llmUserMessage
      );

      AIService.startChat(config, apiKey, llmMessages, {
        onChunk: (chunk) => {
          this.handleStreamChunk(chunk.contentDelta, chunk.thinkingDelta);
        },
        onEnd: (fullText: string, truncated?: boolean) => {
          this.handleStreamEnd(fullText, truncated === true).catch((error: Error) => {
            hilog.error(DOMAIN, TAG, 'handleStreamEnd failed: %{public}s', error.message);
            this.handleStreamError(error.message.length > 0 ? error.message : '流式结束处理失败');
          });
        },
        onError: (message: string) => {
          this.handleStreamError(message);
        }
      });
    } catch (error) {
      this.uiState.isStreaming = false;
      if (assistantAdded) {
        this.removeEmptyStreamingAssistant();
      }
      this.bumpRevision();
      await this.persistHistory();
      hilog.error(DOMAIN, TAG, 'sendMessage failed: %{public}s', ChatViewModel.formatError(error));
      throw ChatViewModel.toSendError(error);
    }
  }

  private static formatError(error: Object): string {
    if (error instanceof Error) {
      return error.message;
    }
    const biz = error as BusinessError;
    return `BusinessError(${biz.code})`;
  }

  private static toSendError(error: Object): Error {
    if (error instanceof Error && error.message.length > 0) {
      return error;
    }
    const biz = error as BusinessError;
    if (biz.code !== undefined) {
      return new Error(`发送失败（错误码 ${biz.code}）`);
    }
    return new Error('发送失败，请检查设置中的模型与 API Key 是否已保存');
  }

  private removeEmptyStreamingAssistant(): void {
    const msgs = this.uiState.messages.slice();
    if (msgs.length === 0) {
      return;
    }
    const last = msgs[msgs.length - 1];
    if (last.role === 'assistant' && last.isStreaming && last.content.length === 0) {
      msgs.pop();
      this.uiState.messages = msgs;
    }
  }

  abortStream(): void {
    if (!this.uiState.isStreaming) {
      return;
    }
    this.clearStreamUiBumpTimer();
    AIService.abort();
    this.finishStreamingAssistant('（已停止生成）');
    this.uiState.isStreaming = false;
    this.planOnlyRound = false;
    this.clarificationOnlyRound = false;
    this.generateFlowAnnounced = false;
    this.flushStreamUiBump();
    this.persistHistory();
  }

  async confirmPlan(planMessageId: string): Promise<void> {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，请稍候');
    }
    const planMsg = ChatViewModel.findMessageById(this.uiState.messages, planMessageId);
    if (planMsg === null || planMsg.kind !== 'plan-confirm') {
      throw new Error('计划消息不存在');
    }
    if (planMsg.planStatus !== 'pending') {
      throw new Error('该计划已处理');
    }
    planMsg.planStatus = 'confirmed';
    this.bumpRevision();
    const original = planMsg.originalUserMessage.length > 0 ?
      planMsg.originalUserMessage : this.pendingOriginalUserMessage;
    this.pendingOriginalUserMessage = original;
    const followUp = buildFollowUpGenerationInstruction(original, planMsg.planRequirements, planMsg.planTasks);
    await this.sendFollowUpMessage('已确认计划，开始生成', followUp);
  }

  cancelPlan(planMessageId: string): void {
    const planMsg = ChatViewModel.findMessageById(this.uiState.messages, planMessageId);
    if (planMsg === null || planMsg.kind !== 'plan-confirm') {
      return;
    }
    planMsg.planStatus = 'cancelled';
    this.bumpRevision();
    this.persistHistory();
  }

  selectClarifyOption(messageId: string, questionIndex: number, optionId: string): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm' || msg.clarifyStatus !== 'pending') {
      return;
    }
    if (questionIndex < 0 || questionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    msg.clarifyQuestions[questionIndex].selectedOptionId = optionId;
    this.refreshMessagesReference();
    this.bumpRevision();
    this.persistHistory();
  }

  selectClarifyOptionAndSwitch(messageId: string, questionIndex: number, optionId: string, nextQuestionIndex: number): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm' || msg.clarifyStatus !== 'pending') {
      return;
    }
    if (questionIndex < 0 || questionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    if (nextQuestionIndex < 0 || nextQuestionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    msg.clarifyQuestions[questionIndex].selectedOptionId = optionId;
    msg.clarifyCurrentIndex = nextQuestionIndex;
    this.refreshMessagesReference();
    this.bumpRevision();
    this.persistHistory();
  }

  updateClarifyCustomAnswer(messageId: string, questionIndex: number, value: string): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm' || msg.clarifyStatus !== 'pending') {
      return;
    }
    if (questionIndex < 0 || questionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    msg.clarifyQuestions[questionIndex].customAnswer = value;
    this.refreshMessagesReference();
    this.bumpRevision();
    this.persistHistory();
  }

  updateClarifyCustomAnswerAndSwitch(messageId: string, questionIndex: number, value: string, nextQuestionIndex: number): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm' || msg.clarifyStatus !== 'pending') {
      return;
    }
    if (questionIndex < 0 || questionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    if (nextQuestionIndex < 0 || nextQuestionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    msg.clarifyQuestions[questionIndex].customAnswer = value;
    msg.clarifyCurrentIndex = nextQuestionIndex;
    this.refreshMessagesReference();
    this.bumpRevision();
    this.persistHistory();
  }

  switchClarifyQuestion(messageId: string, questionIndex: number): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm') {
      return;
    }
    if (questionIndex < 0 || questionIndex >= msg.clarifyQuestions.length) {
      return;
    }
    msg.clarifyCurrentIndex = questionIndex;
    this.refreshMessagesReference();
    this.bumpRevision();
    this.persistHistory();
  }

  async confirmClarification(messageId: string): Promise<void> {
    if (this.uiState.isStreaming) {
      throw new Error('正在生成回复，请稍候');
    }
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm') {
      throw new Error('澄清消息不存在');
    }
    if (msg.clarifyStatus !== 'pending') {
      throw new Error('该澄清已处理');
    }
    if (!this.hasExplicitClarifyAnswers(msg)) {
      throw new Error('请先完成所有追问选择');
    }
    msg.clarifyStatus = 'confirmed';
    this.bumpRevision();
    const original = msg.originalUserMessage.length > 0 ? msg.originalUserMessage : this.pendingOriginalUserMessage;
    this.pendingOriginalUserMessage = original;
    const answers = this.buildClarifyAnswers(msg);
    const followUp = buildClarifiedGenerationInstruction(original, msg.clarifyQuestions, answers);
    await this.sendFollowUpMessage(this.buildClarifyAnswerBubbleText(msg, answers), followUp);
  }

  cancelClarification(messageId: string): void {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    if (msg === null || msg.kind !== 'clarify-confirm') {
      return;
    }
    msg.clarifyStatus = 'cancelled';
    this.bumpRevision();
    this.persistHistory();
  }

  private async sendFollowUpMessage(displayText: string, llmUserMessage: string): Promise<void> {
    const userMsg = new ChatMessage(`user-${Date.now()}`, 'user', displayText);
    const withUser = this.uiState.messages.slice();
    withUser.push(userMsg);
    this.uiState.messages = withUser;
    this.planOnlyRound = false;
    this.bumpRevision();

    const original = this.pendingOriginalUserMessage.length > 0 ?
      this.pendingOriginalUserMessage : displayText;
    if (shouldUseOrchestrator(original)) {
      await this.runOrchestratedGeneration(original, this.uiState.messages.slice(0, this.uiState.messages.length - 1));
      return;
    }

    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();

    const assistantMsg = new ChatMessage(`asst-${Date.now()}`, 'assistant', '');
    assistantMsg.isStreaming = true;
    assistantMsg.kind = 'message';
    const withAssistant = this.uiState.messages.slice();
    withAssistant.push(assistantMsg);
    this.uiState.messages = withAssistant;
    this.streamingAssistantId = assistantMsg.id;
    this.streamingThinkingId = '';
    this.streamingRawText = '';
    this.streamingThinkingText = '';
    this.stepAnalyzeId = '';
    this.stepGenerateId = '';
    this.stepReviewId = '';
    this.stepWriteId = '';
    this.isGenerateFlow = false;
    this.generateFlowAnnounced = false;
    this.formatRetryUsed = false;
    this.missingAssetRetryUsed = false;
    this.qualityReviewRetryUsed = false;
    this.truncationRetryUsed = false;
    this.stepAnalyzeId = this.insertStepBeforeAssistant('分析需求', '执行已确认计划…', 'running');
    this.uiState.isStreaming = true;
    this.clearStreamUiBumpTimer();
    this.bumpRevision();

    const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
    const llmMessages = await ContextMemoryService.buildMessages(
      this.projectRoot,
      this.projectName,
      currentPage,
      this.uiState.messages.slice(0, this.uiState.messages.length - 2),
      llmUserMessage
    );

    AIService.startChat(config, apiKey, llmMessages, {
      onChunk: (chunk) => {
        this.handleStreamChunk(chunk.contentDelta, chunk.thinkingDelta);
      },
      onEnd: (fullText: string, truncated?: boolean) => {
        this.handleStreamEnd(fullText, truncated === true).catch((error: Error) => {
          hilog.error(DOMAIN, TAG, 'handleStreamEnd failed: %{public}s', error.message);
          this.handleStreamError(error.message.length > 0 ? error.message : '流式结束处理失败');
        });
      },
      onError: (message: string) => {
        this.handleStreamError(message);
      }
    });
  }

  private beginOrchestratorTurn(): void {
    const oldAnchor = this.findStreamingAssistant();
    if (oldAnchor !== null) {
      oldAnchor.isStreaming = false;
    }
    this.streamingAssistantId = '';
    this.streamingThinkingId = '';
    this.streamingRawText = '';
    this.streamingThinkingText = '';
    this.resetOrchestratorStepIds();
    this.stepAnalyzeId = '';
    this.stepGenerateId = '';
    this.stepReviewId = '';
    this.stepWriteId = '';

    const assistantMsg = new ChatMessage(`asst-${Date.now()}`, 'assistant', '');
    assistantMsg.isStreaming = true;
    assistantMsg.kind = 'message';
    const withAssistant = this.uiState.messages.slice();
    withAssistant.push(assistantMsg);
    this.uiState.messages = withAssistant;
    this.streamingAssistantId = assistantMsg.id;
    this.stepAnalyzeId = this.insertStepBeforeAssistant('分析需求', '多页编排生成…', 'running');
  }

  private resetOrchestratorStepIds(): void {
    this.stepOrchestratorPlanId = '';
    this.stepOrchestratorStyleId = '';
    this.stepOrchestratorPagesId = '';
    this.stepOrchestratorScriptId = '';
    this.stepOrchestratorReviewId = '';
    this.stepOrchestratorAssembleId = '';
  }

  private routeOrchestratorStep(event: OrchestratorStepEvent): void {
    const label = ChatViewModel.getOrchestratorPhaseLabel(event.phase);
    const detail = event.phase === 'pages' ?
      ChatViewModel.buildOrchestratorPagesDetail(event) : event.detail;
    const stepId = this.getOrchestratorStepId(event.phase);
    if (stepId.length === 0) {
      const newId = this.insertStepBeforeAssistant(label, detail, event.status);
      this.setOrchestratorStepId(event.phase, newId);
    } else {
      this.patchStep(stepId, detail, event.status);
    }
    this.bumpRevision();
  }

  private finalizeOrchestratorSteps(): void {
    const ids: string[] = [
      this.stepOrchestratorPlanId,
      this.stepOrchestratorStyleId,
      this.stepOrchestratorPagesId,
      this.stepOrchestratorScriptId,
      this.stepOrchestratorReviewId,
      this.stepOrchestratorAssembleId
    ];
    for (let i = 0; i < ids.length; i++) {
      if (ids[i].length === 0) {
        continue;
      }
      const status = this.getStepStatus(ids[i]);
      if (status === 'running') {
        const detail = this.getStepDetail(ids[i]);
        this.patchStep(ids[i], detail, 'completed');
      }
    }
  }

  private getOrchestratorStepId(phase: OrchestratorPhase): string {
    if (phase === 'plan') {
      return this.stepOrchestratorPlanId;
    }
    if (phase === 'style') {
      return this.stepOrchestratorStyleId;
    }
    if (phase === 'pages') {
      return this.stepOrchestratorPagesId;
    }
    if (phase === 'script') {
      return this.stepOrchestratorScriptId;
    }
    if (phase === 'review') {
      return this.stepOrchestratorReviewId;
    }
    return this.stepOrchestratorAssembleId;
  }

  private setOrchestratorStepId(phase: OrchestratorPhase, stepId: string): void {
    if (phase === 'plan') {
      this.stepOrchestratorPlanId = stepId;
      return;
    }
    if (phase === 'style') {
      this.stepOrchestratorStyleId = stepId;
      return;
    }
    if (phase === 'pages') {
      this.stepOrchestratorPagesId = stepId;
      return;
    }
    if (phase === 'script') {
      this.stepOrchestratorScriptId = stepId;
      return;
    }
    if (phase === 'review') {
      this.stepOrchestratorReviewId = stepId;
      return;
    }
    this.stepOrchestratorAssembleId = stepId;
  }

  private static getOrchestratorPhaseLabel(phase: OrchestratorPhase): string {
    if (phase === 'plan') {
      return '规划页面';
    }
    if (phase === 'style') {
      return '设计样式';
    }
    if (phase === 'pages') {
      return '生成页面';
    }
    if (phase === 'script') {
      return '生成交互脚本';
    }
    if (phase === 'review') {
      return '审查结果';
    }
    return '组装项目';
  }

  private static buildOrchestratorPagesDetail(event: OrchestratorStepEvent): string {
    const lines: string[] = [];
    if (event.currentPaths.length > 0 && event.pageTotal > 0) {
      const from = event.pageDone + 1;
      const to = event.pageDone + event.currentPaths.length;
      lines.push(`正在生成 ${from}/${event.pageTotal}：${event.currentPaths.join('、')}`);
    } else if (event.status === 'completed' && event.pageTotal > 0) {
      lines.push(`已完成 ${event.pageDone}/${event.pageTotal} 个页面`);
    }
    if (event.completedPaths.length > 0) {
      lines.push('已完成：');
      for (let i = 0; i < event.completedPaths.length; i++) {
        lines.push(`· ${event.completedPaths[i]}`);
      }
    }
    if (event.detail.length > 0) {
      lines.push(event.detail);
    }
    if (lines.length === 0) {
      return '准备生成页面…';
    }
    return lines.join('\n');
  }

  private async runOrchestratedGeneration(userMessage: string, contextMessages: ChatMessage[]): Promise<void> {
    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();

    this.beginOrchestratorTurn();
    this.isGenerateFlow = true;
    this.generateFlowAnnounced = false;
    this.formatRetryUsed = false;
    this.missingAssetRetryUsed = false;
    this.qualityReviewRetryUsed = false;
    this.truncationRetryUsed = false;
    this.pendingOriginalUserMessage = userMessage;
    this.uiState.isStreaming = true;
    this.bumpRevision();

    try {
      const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
      const orchestratorResult = await GenerationOrchestratorService.run(
        this.projectRoot,
        this.projectName,
        userMessage,
        currentPage,
        contextMessages,
        config,
        apiKey,
        {
          onStep: (event: OrchestratorStepEvent) => {
            this.routeOrchestratorStep(event);
          }
        }
      );

      this.patchStep(this.stepAnalyzeId, '已理解需求', 'completed');
      this.finalizeOrchestratorSteps();

      let filesToApply = orchestratorResult.files;
      if (ChatViewModel.hasGeneratedHtml(filesToApply)) {
        filesToApply = await this.runPrototypeQualityReview(
          filesToApply,
          orchestratorResult.manifest.expectedPageCount,
          orchestratorResult.manifest.pages.length
        );
      }
      const anchor = this.findStreamingAssistant();
      if (anchor !== null && anchor.kind === 'message') {
        anchor.isStreaming = false;
        anchor.content = '';
      }
      if (this.stepWriteId.length === 0) {
        this.stepWriteId = this.insertStepBeforeAssistant('写入项目文件', '准备写入…', 'running');
      }
      this.uiState.isStreaming = false;
      this.bumpRevision();
      await this.requestApplyFiles(filesToApply);
    } catch (error) {
      this.finalizeOrchestratorSteps();
      const message = error instanceof Error ? error.message : '编排生成失败';
      this.handleStreamError(message);
    }
  }

  private convertMessageToFallbackClarification(msg: ChatMessage, questionText: string): void {
    msg.kind = 'clarify-confirm';
    msg.content = '需求还不够明确，请选择以下方案，确认后将一次性完整生成。';
    msg.clarifyQuestions = [this.buildFallbackClarifyQuestion(questionText)];
    msg.clarifyStatus = 'pending';
    msg.clarifyCurrentIndex = 0;
    msg.originalUserMessage = this.pendingOriginalUserMessage;
  }

  private buildFallbackClarifyQuestion(questionText: string): ClarifyQuestionItem {
    const question = new ClarifyQuestionItem();
    question.id = 'clarify-scope';
    question.title = ChatViewModel.compactClarifyTitle(questionText);
    question.options = [
      ChatViewModel.createClarifyOption('recommended', '采用 AI 推荐方案，直接补齐缺失细节', true, false),
      ChatViewModel.createClarifyOption('complete', '按完整多页面原型生成，覆盖主要流程', false, false),
      ChatViewModel.createClarifyOption('custom', '自定义', false, true)
    ];
    return question;
  }

  private static createClarifyOption(
    id: string,
    label: string,
    recommended: boolean,
    custom: boolean
  ): ClarifyOptionItem {
    const option = new ClarifyOptionItem();
    option.id = id;
    option.label = label;
    option.recommended = recommended;
    option.custom = custom;
    return option;
  }

  private static compactClarifyTitle(text: string): string {
    const cleaned = text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (cleaned.length === 0) {
      return '请选择生成范围与补充细节';
    }
    if (cleaned.length > 80) {
      return `${cleaned.substring(0, 80)}…`;
    }
    return cleaned;
  }

  private static shouldConvertTextToClarification(displayText: string, currentContent: string): boolean {
    const text = displayText.length > 0 ? displayText : currentContent;
    if (text.length === 0 || text.indexOf('<files') >= 0) {
      return false;
    }
    return text.indexOf('?') >= 0 || text.indexOf('？') >= 0 ||
      text.indexOf('请问') >= 0 || text.indexOf('需要您') >= 0 || text.indexOf('请补充') >= 0 ||
      text.indexOf('确认') >= 0 || text.indexOf('选择') >= 0;
  }

  private hasExplicitClarifyAnswers(msg: ChatMessage): boolean {
    for (let i = 0; i < msg.clarifyQuestions.length; i++) {
      const q = msg.clarifyQuestions[i];
      if (q.selectedOptionId.length === 0) {
        return false;
      }
      for (let j = 0; j < q.options.length; j++) {
        if (q.options[j].id === q.selectedOptionId && q.options[j].custom && q.customAnswer.trim().length === 0) {
          return false;
        }
      }
    }
    return true;
  }

  private buildClarifyAnswers(msg: ChatMessage): string[] {
    const answers: string[] = [];
    for (let i = 0; i < msg.clarifyQuestions.length; i++) {
      const q = msg.clarifyQuestions[i];
      let answer = '';
      const selectedId = q.selectedOptionId;
      for (let j = 0; j < q.options.length; j++) {
        if (q.options[j].id === selectedId) {
          answer = q.options[j].custom && q.customAnswer.trim().length > 0 ? q.customAnswer.trim() : q.options[j].label;
          break;
        }
      }
      answers.push(answer);
    }
    return answers;
  }

  private buildClarifyAnswerBubbleText(msg: ChatMessage, answers: string[]): string {
    const lines: string[] = ['已补充需求：'];
    for (let i = 0; i < msg.clarifyQuestions.length; i++) {
      const q = msg.clarifyQuestions[i];
      const answer = i < answers.length && answers[i].length > 0 ? answers[i] : '未选择';
      lines.push(`${i + 1}. ${q.title}：${answer}`);
    }
    return lines.join('\n');
  }

  private refreshMessagesReference(): void {
    this.uiState.messages = this.uiState.messages.slice();
  }

  private static findMessageById(messages: ChatMessage[], id: string): ChatMessage | null {
    for (let i = 0; i < messages.length; i++) {
      if (messages[i].id === id) {
        return messages[i];
      }
    }
    return null;
  }

  async handleWritePermissionChoice(choice: WritePermissionChoice): Promise<void> {
    this.uiState.showWritePermissionDialog = false;
    const allowed = await WritePermissionService.getInstance().applyChoice(this.projectRoot, choice);
    this.bumpRevision();
    if (!allowed) {
      this.patchStep(this.stepWriteId, '已拒绝写入', 'failed');
      await this.persistHistory();
      return;
    }
    await this.applyPendingFiles('overwrite');
  }

  private handleStreamChunk(contentDelta: string, thinkingDelta: string): void {
    if (thinkingDelta.length > 0) {
      this.appendThinkingDelta(thinkingDelta);
      this.scheduleStreamUiBump();
    }
    if (contentDelta.length > 0) {
      this.finishThinkingStream();
      this.streamingRawText += contentDelta;
      if (!this.isGenerateFlow && !this.clarificationOnlyRound) {
        const msg = this.findStreamingAssistant();
        if (msg !== null) {
          msg.content += contentDelta;
        }
      }
      this.scheduleStreamUiBump();
    }
  }

  private appendThinkingDelta(delta: string): void {
    if (delta === 'null' || delta === 'undefined') {
      return;
    }
    let thinkingMsg = this.findStreamingThinking();
    if (thinkingMsg === null) {
      thinkingMsg = new ChatMessage(`think-${Date.now()}`, 'assistant', '');
      thinkingMsg.kind = 'thinking';
      thinkingMsg.isStreaming = true;
      const msgs = this.uiState.messages.slice();
      let insertAt = msgs.length;
      for (let i = 0; i < msgs.length; i++) {
        if (msgs[i].id === this.streamingAssistantId) {
          insertAt = i;
          break;
        }
      }
      msgs.splice(insertAt, 0, thinkingMsg);
      this.streamingThinkingId = thinkingMsg.id;
      this.uiState.messages = msgs;
      this.bumpRevision();
    }
    thinkingMsg.content += delta;
    this.streamingThinkingText += delta;
  }

  private finishThinkingStream(): void {
    const thinkingMsg = this.findStreamingThinking();
    if (thinkingMsg !== null && thinkingMsg.isStreaming) {
      thinkingMsg.isStreaming = false;
    }
  }

  private looksLikeGenerateBuffer(text: string): boolean {
    const lower = text.toLowerCase();
    return lower.indexOf('<file') >= 0 ||
      lower.indexOf('<files>') >= 0 ||
      lower.indexOf('```html') >= 0 ||
      lower.indexOf('```css') >= 0 ||
      lower.indexOf('```js') >= 0 ||
      lower.indexOf('```javascript') >= 0 ||
      lower.indexOf('```xml') >= 0;
  }

  private refreshGenerationSteps(): void {
    if (!this.uiState.isStreaming) {
      return;
    }
    const combined = CodeParser.mergeBuffers(this.streamingRawText, this.streamingThinkingText);
    if (!this.looksLikeGenerateBuffer(combined)) {
      return;
    }
    const parsed = CodeParser.parseWithFallback(this.streamingRawText, this.streamingThinkingText);
    if (parsed.files.length === 0 && !this.looksLikeGenerateBuffer(combined)) {
      return;
    }
    this.isGenerateFlow = true;
    const assistant = this.findStreamingAssistant();
    if (assistant !== null) {
      assistant.content = '';
    }
    this.patchStepIfActive(this.stepAnalyzeId, '已理解需求', 'completed');
    const generateStatus = this.getStepStatus(this.stepGenerateId);
    if (generateStatus === 'completed' || generateStatus === 'failed') {
      return;
    }
    if (this.stepGenerateId.length === 0) {
      this.stepGenerateId = this.insertStepBeforeAssistant(
        '生成代码',
        CodeParser.formatFileTypeStatus(parsed.files),
        'running'
      );
    } else {
      this.patchStep(
        this.stepGenerateId,
        CodeParser.formatFileTypeStatus(parsed.files),
        'running'
      );
    }
  }

  private async handleStreamEnd(fullText: string, truncated: boolean = false): Promise<void> {
    this.clearStreamUiBumpTimer();
    this.finishThinkingStream();
    this.streamingRawText = fullText.length > 0 ? fullText : this.streamingRawText;
    const parsed = CodeParser.parseWithFallback(this.streamingRawText, this.streamingThinkingText);
    hilog.info(DOMAIN, TAG, 'stream end parsed files=%{public}d mode=%{public}s',
      parsed.files.length, parsed.mode);
    const msg = this.findStreamingAssistant();

    if (this.clarificationOnlyRound) {
      const clarifyParsed = parseClarificationContent(this.streamingRawText);
      if (clarifyParsed.hasClarificationMode && clarifyParsed.questions.length > 0 && msg !== null) {
        msg.isStreaming = false;
        msg.kind = 'clarify-confirm';
        msg.content = '需求还不够明确，请选择以下方案，确认后将一次性完整生成。';
        msg.clarifyQuestions = clarifyParsed.questions.slice();
        msg.clarifyStatus = 'pending';
        msg.clarifyCurrentIndex = 0;
        msg.originalUserMessage = this.pendingOriginalUserMessage;
        this.patchStep(this.stepAnalyzeId, '需要补充需求', 'completed');
        this.patchStep(this.stepGenerateId, '等待选择方案', 'completed');
        this.uiState.isStreaming = false;
        this.clarificationOnlyRound = false;
        this.generateFlowAnnounced = false;
        this.flushStreamUiBump();
        await this.persistHistory();
        return;
      }
    }

    if (this.planOnlyRound) {
      const planParsed = parsePlanContent(this.streamingRawText);
      if (planParsed.hasPlanMode && msg !== null) {
        msg.isStreaming = false;
        msg.kind = 'plan-confirm';
        msg.content = parsed.displayText.length > 0 ? parsed.displayText : '请确认以下计划后开始生成';
        msg.planRequirements = planParsed.requirements.slice();
        msg.planTasks = planParsed.plan.slice();
        msg.planStatus = 'pending';
        msg.originalUserMessage = this.pendingOriginalUserMessage;
        this.patchStep(this.stepAnalyzeId, '计划已生成', 'completed');
        this.patchStep(this.stepGenerateId, '等待确认', 'completed');
        this.uiState.isStreaming = false;
        this.planOnlyRound = false;
        this.generateFlowAnnounced = false;
        this.flushStreamUiBump();
        await this.persistHistory();
        return;
      }
    }

    this.patchStep(this.stepAnalyzeId, '已理解需求', 'completed');

    if (parsed.files.length > 0) {
      this.isGenerateFlow = true;
      let filesToApply = parsed.files;
      if (truncated) {
        const expectedPages = extractRequestedPageCount(this.pendingOriginalUserMessage);
        const htmlCount = ChatViewModel.countHtmlFiles(filesToApply);
        if (expectedPages >= 3 && htmlCount < expectedPages && !this.truncationRetryUsed) {
          this.truncationRetryUsed = true;
          const continued = await this.retryTruncationContinuation(filesToApply, expectedPages);
          if (continued.length > 0) {
            filesToApply = mergeParsedFiles(filesToApply, continued);
          }
        }
      }
      if (ChatViewModel.hasGeneratedHtml(filesToApply)) {
        filesToApply = await this.runPrototypeQualityReview(
          filesToApply,
          extractRequestedPageCount(this.pendingOriginalUserMessage),
          0
        );
      }
      if (msg !== null) {
        msg.isStreaming = false;
        msg.content = '';
        msg.kind = 'message';
      }
      this.patchStep(
        this.stepGenerateId,
        CodeParser.formatFileTypeStatus(filesToApply),
        'completed'
      );
      if (this.stepWriteId.length === 0) {
        this.stepWriteId = this.insertStepBeforeAssistant('写入项目文件', '准备写入…', 'running');
        this.notifyUiListeners();
      }
      this.uiState.isStreaming = false;
      this.generateFlowAnnounced = false;
      this.clearStreamUiBumpTimer();
      this.bumpRevision();
      await this.requestApplyFiles(filesToApply);
      return;
    }

    if ((this.isGenerateFlow || ChatViewModel.isExplicitGenerationRequest(this.pendingOriginalUserMessage)) &&
      !this.formatRetryUsed) {
      this.formatRetryUsed = true;
      this.isGenerateFlow = true;
      const retried = await this.retryFormatGeneration();
      if (retried) {
        return;
      }
    }

    if (msg !== null) {
      msg.isStreaming = false;
      if (!this.isGenerateFlow && ChatViewModel.shouldConvertTextToClarification(parsed.displayText, msg.content)) {
        this.convertMessageToFallbackClarification(msg, parsed.displayText.length > 0 ? parsed.displayText : msg.content);
        this.patchStep(this.stepGenerateId, '等待选择方案', 'completed');
        this.uiState.isStreaming = false;
        this.generateFlowAnnounced = false;
        this.flushStreamUiBump();
        await this.persistHistory();
        return;
      }
      if (this.isGenerateFlow) {
        msg.content = '未能解析到可写入的 HTML/CSS/JS 文件，请重试。';
      } else if (parsed.displayText.length > 0) {
        msg.content = parsed.displayText;
      } else if (msg.content.length === 0) {
        msg.content = '（无文本回复）';
      }
      this.patchStep(this.stepGenerateId, '本次未生成代码文件', 'completed');
    }
    this.uiState.isStreaming = false;
    this.generateFlowAnnounced = false;
    this.flushStreamUiBump();
    await this.persistHistory();
  }

  private handleStreamError(message: string): void {
    this.clearStreamUiBumpTimer();
    this.finishStreamingAssistant(message);
    this.patchStep(this.stepAnalyzeId, message, 'failed');
    this.patchStep(this.stepGenerateId, message, 'failed');
    this.patchStep(this.stepReviewId, message, 'failed');
    this.patchStep(this.stepWriteId, message, 'failed');
    this.uiState.isStreaming = false;
    this.generateFlowAnnounced = false;
    this.persistHistory();
    this.flushStreamUiBump();
    hilog.warn(DOMAIN, TAG, 'stream error: %{public}s', message);
  }

  private finishStreamingAssistant(suffix: string): void {
    const msg = this.findStreamingAssistant();
    if (msg !== null) {
      msg.isStreaming = false;
      if (msg.content.length === 0) {
        msg.content = suffix;
      } else if (!this.isGenerateFlow) {
        msg.content += `\n\n${suffix}`;
      }
    }
  }

  private insertStepBeforeAssistant(label: string, detail: string, status: StepStatus): string {
    const stepMsg = new ChatMessage(`step-${Date.now()}`, 'assistant', '');
    stepMsg.kind = 'step';
    stepMsg.stepInfo.label = label;
    stepMsg.stepInfo.detail = detail;
    stepMsg.stepInfo.status = status;
    const msgs = this.uiState.messages.slice();
    let insertAt = msgs.length;
    for (let i = 0; i < msgs.length; i++) {
      if (msgs[i].id === this.streamingAssistantId) {
        insertAt = i;
        break;
      }
    }
    msgs.splice(insertAt, 0, stepMsg);
    this.uiState.messages = msgs;
    this.uiState.stepRevision++;
    return stepMsg.id;
  }

  private patchStep(stepId: string, detail: string, status: StepStatus): void {
    if (stepId.length === 0) {
      return;
    }
    for (let i = 0; i < this.uiState.messages.length; i++) {
      if (this.uiState.messages[i].id === stepId) {
        const step = this.uiState.messages[i].stepInfo;
        step.detail = detail;
        step.status = status;
        this.uiState.stepRevision++;
        this.notifyUiListeners();
        return;
      }
    }
    hilog.warn(DOMAIN, TAG, 'patchStep missed id=%{public}s', stepId);
  }

  private patchStepIfActive(stepId: string, detail: string, status: StepStatus): void {
    if (stepId.length === 0) {
      return;
    }
    const currentStatus = this.getStepStatus(stepId);
    if (currentStatus === 'completed' || currentStatus === 'failed') {
      return;
    }
    this.patchStep(stepId, detail, status);
  }

  private bumpRevisionMessages(): void {
    this.bumpRevision();
  }

  /** 流式阶段供 UI 读取实时正文，避免频繁 slice 消息数组 */
  getMessageContent(messageId: string): string {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    return msg !== null ? msg.content : '';
  }

  /** 流式阶段各 isStreaming 消息 content 长度之和 + 原始流缓冲，驱动轻量 UI 刷新 */
  getStreamTailLength(): number {
    let total = this.streamingRawText.length + this.streamingThinkingText.length;
    for (let i = 0; i < this.uiState.messages.length; i++) {
      const msg = this.uiState.messages[i];
      if (msg.isStreaming) {
        total += msg.content.length;
      }
    }
    return total;
  }

  getStepRevision(): number {
    return this.uiState.stepRevision;
  }

  getStepLabel(messageId: string): string {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    return msg !== null && msg.kind === 'step' ? msg.stepInfo.label : '';
  }

  getStepDetail(messageId: string): string {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    return msg !== null && msg.kind === 'step' ? msg.stepInfo.detail : '';
  }

  getStepStatus(messageId: string): StepStatus {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    return msg !== null && msg.kind === 'step' ? msg.stepInfo.status : 'completed';
  }

  getStepDetailVisible(messageId: string): boolean {
    const msg = ChatViewModel.findMessageById(this.uiState.messages, messageId);
    return msg !== null && msg.kind === 'step' ? msg.stepInfo.detailVisible : true;
  }

  toggleStepDetailExpanded(messageId: string): void {
    for (let i = 0; i < this.uiState.messages.length; i++) {
      const message = this.uiState.messages[i];
      if (message.id === messageId && message.kind === 'step') {
        message.stepInfo.detailVisible = !message.stepInfo.detailVisible;
        this.uiState.stepRevision++;
        this.notifyUiListeners();
        return;
      }
    }
  }

  private findStreamingAssistant(): ChatMessage | null {
    if (this.streamingAssistantId.length === 0) {
      return null;
    }
    for (let i = this.uiState.messages.length - 1; i >= 0; i--) {
      if (this.uiState.messages[i].id === this.streamingAssistantId) {
        return this.uiState.messages[i];
      }
    }
    return null;
  }

  private findStreamingThinking(): ChatMessage | null {
    if (this.streamingThinkingId.length === 0) {
      return null;
    }
    for (let i = this.uiState.messages.length - 1; i >= 0; i--) {
      if (this.uiState.messages[i].id === this.streamingThinkingId) {
        return this.uiState.messages[i];
      }
    }
    return null;
  }

  private static yieldToUi(): Promise<void> {
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        resolve();
      }, 0);
    });
  }

  private async runPrototypeQualityReview(
    files: ParsedFileEntry[],
    expectedPageCount: number = 0,
    manifestPageCount: number = 0
  ): Promise<ParsedFileEntry[]> {
    if (this.stepReviewId.length === 0) {
      this.stepReviewId = this.insertStepBeforeAssistant('反思核查', '正在检查生成结果…', 'running');
      this.notifyUiListeners();
    }

    let filesToApply = normalizeSharedAssetPaths(files);
    const userMessage = this.pendingOriginalUserMessage;

    this.patchStep(this.stepReviewId, '检查页面覆盖…', 'running');
    await ChatViewModel.yieldToUi();

    this.patchStep(this.stepReviewId, '检查样式匹配…', 'running');
    await ChatViewModel.yieldToUi();

    this.patchStep(this.stepReviewId, '检查交互脚本…', 'running');
    await ChatViewModel.yieldToUi();

    const combinedHtml = combineHtmlFromFiles(filesToApply);
    const isCourseware = isCoursewareRequest(userMessage) ||
      detectHtmlStructure(combinedHtml, filesToApply) === HtmlStructureKind.PPT_SLIDE;
    if (isCourseware) {
      this.patchStep(this.stepReviewId, '检查课件分页与导航链接…', 'running');
      await ChatViewModel.yieldToUi();
    }

    let issues = collectPrototypeQualityIssues(
      filesToApply,
      userMessage,
      expectedPageCount > 0 ? expectedPageCount : extractRequestedPageCount(userMessage),
      manifestPageCount
    );
    let missingCss = !ChatViewModel.hasGeneratedExt(filesToApply, '.css') ||
      !isAdequatePrototypeCss(combinedHtml, findSharedStylesheetContent(filesToApply), filesToApply);
    let missingJs = !ChatViewModel.hasGeneratedExt(filesToApply, '.js') ||
      !isCustomJsForHtml(combinedHtml, findFileContent(filesToApply, 'script.js'), filesToApply);

    const needsRemedy = issues.length > 0 || missingCss || missingJs;
    if (needsRemedy) {
      this.patchStep(this.stepReviewId, '发现缺失，正在补齐…', 'running');
      if ((missingCss || missingJs) && !this.missingAssetRetryUsed) {
        this.missingAssetRetryUsed = true;
        const retryFiles = await this.retryMissingAssets(filesToApply, missingCss, missingJs);
        filesToApply = mergeParsedFiles(filesToApply, retryFiles);
      }
      issues = collectPrototypeQualityIssues(
        filesToApply,
        userMessage,
        expectedPageCount > 0 ? expectedPageCount : extractRequestedPageCount(userMessage),
        manifestPageCount
      );
      missingCss = !ChatViewModel.hasGeneratedExt(filesToApply, '.css') ||
        !isAdequatePrototypeCss(
          combineHtmlFromFiles(filesToApply),
          findSharedStylesheetContent(filesToApply),
          filesToApply
        );
      missingJs = !ChatViewModel.hasGeneratedExt(filesToApply, '.js') ||
        !isCustomJsForHtml(
          combineHtmlFromFiles(filesToApply),
          findFileContent(filesToApply, 'script.js'),
          filesToApply
        );
      if ((issues.length > 0 || missingCss || missingJs) && !this.qualityReviewRetryUsed) {
        this.qualityReviewRetryUsed = true;
        const fixPrompt = buildQualityFixRetryPrompt(userMessage, issues, missingCss, missingJs);
        const fixFiles = await this.retryQualityFix(filesToApply, fixPrompt);
        if (fixFiles.length > 0) {
          filesToApply = mergeParsedFiles(filesToApply, fixFiles);
        }
        issues = collectPrototypeQualityIssues(
        filesToApply,
        userMessage,
        expectedPageCount > 0 ? expectedPageCount : extractRequestedPageCount(userMessage),
        manifestPageCount
      );
        missingCss = !ChatViewModel.hasGeneratedExt(filesToApply, '.css') ||
          !isAdequatePrototypeCss(
            combineHtmlFromFiles(filesToApply),
            findSharedStylesheetContent(filesToApply),
            filesToApply
          );
        missingJs = !ChatViewModel.hasGeneratedExt(filesToApply, '.js') ||
          !isCustomJsForHtml(
            combineHtmlFromFiles(filesToApply),
            findFileContent(filesToApply, 'script.js'),
            filesToApply
          );
      }
    }

    const summaryLines: string[] = ['核查完成'];
    if (issues.length === 0 && !missingCss && !missingJs) {
      summaryLines.push('页面覆盖、样式与交互均符合要求');
    } else {
      if (missingCss || missingJs) {
        summaryLines.push('共享 styles.css / script.js 仍不完善，写盘引擎将按结构自动补齐');
      }
      for (let i = 0; i < issues.length; i++) {
        summaryLines.push(issues[i].message);
      }
    }
    this.patchStep(this.stepReviewId, summaryLines.join('\n'), 'completed');

    if (missingCss || missingJs) {
      const statusHtml = combineHtmlFromFiles(filesToApply);
      const structureHint = detectHtmlStructure(statusHtml, filesToApply) === HtmlStructureKind.PPT_SLIDE ?
        '写盘引擎将按 PPT/slide 结构自动补齐 styles.css / script.js' :
        '写盘引擎将按 HTML 结构自动补齐 styles.css / script.js';
      this.patchStep(
        this.stepGenerateId,
        `${CodeParser.formatFileTypeStatus(filesToApply)}\n模型未提供匹配结构的定制共享资源，${structureHint} 后继续写入。`,
        'running'
      );
    }

    return filesToApply;
  }

  private async retryQualityFix(
    parsedFiles: ParsedFileEntry[],
    retryPrompt: string
  ): Promise<ParsedFileEntry[]> {
    hilog.warn(DOMAIN, TAG, 'quality review retry triggered');
    this.patchStep(
      this.stepReviewId,
      `${CodeParser.formatFileTypeStatus(parsedFiles)}\n正在请求模型补充缺失页面/样式/交互…`,
      'running'
    );
    const originalRawText = this.streamingRawText;
    const originalThinkingText = this.streamingThinkingText;
    this.streamingRawText = '';
    this.streamingThinkingText = '';
    this.uiState.isStreaming = true;
    const msg = this.findStreamingAssistant();
    if (msg !== null) {
      msg.isStreaming = true;
      msg.content = '';
    }
    this.bumpRevision();

    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();
    const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
    const llmMessages = await ContextMemoryService.buildMessages(
      this.projectRoot,
      this.projectName,
      currentPage,
      this.uiState.messages.slice(0, this.uiState.messages.length - 1),
      retryPrompt
    );

    return new Promise<ParsedFileEntry[]>((resolve) => {
      AIService.startChat(config, apiKey, llmMessages, {
        onChunk: (chunk) => {
          this.handleStreamChunk(chunk.contentDelta, chunk.thinkingDelta);
        },
        onEnd: (fullText: string) => {
          const retryRaw = fullText.length > 0 ? fullText : this.streamingRawText;
          const retryThinking = this.streamingThinkingText;
          const retryParsed = CodeParser.parseWithFallback(retryRaw, retryThinking);
          hilog.info(DOMAIN, TAG, 'quality review retry parsed files=%{public}d', retryParsed.files.length);
          this.streamingRawText = originalRawText;
          this.streamingThinkingText = originalThinkingText;
          resolve(retryParsed.files);
        },
        onError: () => {
          this.streamingRawText = originalRawText;
          this.streamingThinkingText = originalThinkingText;
          resolve([]);
        }
      });
    });
  }

  private async retryTruncationContinuation(
    partialFiles: ParsedFileEntry[],
    expectedPageCount: number
  ): Promise<ParsedFileEntry[]> {
    const existingPaths: string[] = [];
    for (let i = 0; i < partialFiles.length; i++) {
      if (/\.html$/i.test(partialFiles[i].relativePath)) {
        existingPaths.push(partialFiles[i].relativePath);
      }
    }
    if (existingPaths.length === 0) {
      return [];
    }
    hilog.warn(DOMAIN, TAG, 'truncation continuation triggered existing=%{public}d expected=%{public}d',
      existingPaths.length, expectedPageCount);
    this.patchStep(
      this.stepGenerateId,
      `输出被截断，正在续写缺失页面（已生成 ${existingPaths.length}/${expectedPageCount}）…`,
      'running'
    );
    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();
    const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
    const prompt = buildStreamContinuationPrompt(
      this.pendingOriginalUserMessage,
      existingPaths,
      expectedPageCount
    );
    const llmMessages = await ContextMemoryService.buildMessages(
      this.projectRoot,
      this.projectName,
      currentPage,
      this.uiState.messages.slice(0, this.uiState.messages.length - 1),
      prompt
    );
    try {
      const response = await AIService.completeChat(config, apiKey, llmMessages);
      const parsed = CodeParser.parseWithFallback(response.fullText, '');
      hilog.info(DOMAIN, TAG, 'truncation continuation parsed files=%{public}d', parsed.files.length);
      return parsed.files;
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'truncation continuation failed: %{public}d', err.code);
      return [];
    }
  }

  private async retryFormatGeneration(): Promise<boolean> {
    const projectFiles = await ContextMemoryService.loadProjectFiles(this.projectRoot);
    const canonical = resolveCanonicalProjectFiles(projectFiles);
    const htmlPages: string[] = [];
    if (canonical !== null) {
      for (let i = 0; i < canonical.paths.length; i++) {
        if (/\.html$/i.test(canonical.paths[i])) {
          htmlPages.push(canonical.paths[i]);
        }
      }
    }
    const retryPrompt = buildFormatRetryPrompt(htmlPages);
    hilog.warn(DOMAIN, TAG, 'format retry triggered');
    this.streamingRawText = '';
    this.streamingThinkingText = '';
    this.uiState.isStreaming = true;
    if (this.streamingAssistantId.length > 0) {
      const msg = this.findStreamingAssistant();
      if (msg !== null) {
        msg.isStreaming = true;
        msg.content = '';
      }
    }
    this.bumpRevision();

    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();
    const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
    const llmMessages = await ContextMemoryService.buildMessages(
      this.projectRoot,
      this.projectName,
      currentPage,
      this.uiState.messages.slice(0, this.uiState.messages.length - 1),
      retryPrompt
    );

    return new Promise<boolean>((resolve) => {
      AIService.startChat(config, apiKey, llmMessages, {
        onChunk: (chunk) => {
          this.handleStreamChunk(chunk.contentDelta, chunk.thinkingDelta);
        },
        onEnd: (fullText: string) => {
          this.handleStreamEnd(fullText).then(() => {
            resolve(true);
          }).catch(() => {
            resolve(false);
          });
        },
        onError: () => {
          resolve(false);
        }
      });
    });
  }

  private async retryMissingAssets(
    parsedFiles: ParsedFileEntry[],
    missingCss: boolean,
    missingJs: boolean
  ): Promise<ParsedFileEntry[]> {
    const retryPrompt = buildMissingAssetRetryPrompt(this.pendingOriginalUserMessage, missingCss, missingJs);
    hilog.warn(DOMAIN, TAG, 'missing asset retry triggered css=%{public}s js=%{public}s',
      missingCss ? 'true' : 'false', missingJs ? 'true' : 'false');
    this.patchStep(
      this.stepGenerateId,
      `${CodeParser.formatFileTypeStatus(parsedFiles)}\n正在补齐定制 styles.css / script.js…`,
      'running'
    );
    const originalRawText = this.streamingRawText;
    const originalThinkingText = this.streamingThinkingText;
    this.streamingRawText = '';
    this.streamingThinkingText = '';
    this.uiState.isStreaming = true;
    const msg = this.findStreamingAssistant();
    if (msg !== null) {
      msg.isStreaming = true;
      msg.content = '';
    }
    this.bumpRevision();

    await AIConfigStore.reload();
    const config = AIConfigStore.getAIConfig();
    const apiKey = AIConfigStore.getApiKey();
    const currentPage = PreviewViewModel.getInstance().uiState.pagePath;
    const llmMessages = await ContextMemoryService.buildMessages(
      this.projectRoot,
      this.projectName,
      currentPage,
      this.uiState.messages.slice(0, this.uiState.messages.length - 1),
      retryPrompt
    );

    return new Promise<ParsedFileEntry[]>((resolve) => {
      AIService.startChat(config, apiKey, llmMessages, {
        onChunk: (chunk) => {
          this.handleStreamChunk(chunk.contentDelta, chunk.thinkingDelta);
        },
        onEnd: (fullText: string) => {
          const retryRaw = fullText.length > 0 ? fullText : this.streamingRawText;
          const retryThinking = this.streamingThinkingText;
          const retryParsed = CodeParser.parseWithFallback(retryRaw, retryThinking);
          hilog.info(DOMAIN, TAG, 'missing asset retry parsed files=%{public}d', retryParsed.files.length);
          this.streamingRawText = originalRawText;
          this.streamingThinkingText = originalThinkingText;
          resolve(retryParsed.files);
        },
        onError: () => {
          this.streamingRawText = originalRawText;
          this.streamingThinkingText = originalThinkingText;
          resolve([]);
        }
      });
    });
  }

  private async requestApplyFiles(files: ParsedFileEntry[]): Promise<void> {
    if (this.uiState.isReadOnly) {
      this.patchStep(this.stepWriteId, PREVIEW_LOCKED_READONLY_MESSAGE, 'failed');
      this.bumpRevisionMessages();
      return;
    }
    if (files.length === 0) {
      hilog.warn(DOMAIN, TAG, 'requestApplyFiles called with empty files');
      this.patchStep(this.stepWriteId, '未解析到可写入文件', 'failed');
      this.bumpRevisionMessages();
      return;
    }
    this.uiState.pendingWriteFiles = files;
    this.uiState.showWritePermissionDialog = false;
    hilog.info(DOMAIN, TAG, 'requestApplyFiles count=%{public}d root=%{public}s',
      files.length, this.projectRoot);
    await this.applyPendingFiles('overwrite');
  }

  private async normalizeFilesForProject(files: ParsedFileEntry[]): Promise<ParsedFileEntry[]> {
    const projectFiles = await ContextMemoryService.loadProjectFiles(this.projectRoot);
    const canonical = resolveCanonicalProjectFiles(projectFiles);
    return normalizeGeneratedToCanonical(files, canonical);
  }

  private async applyPendingFiles(strategy: FileConflictStrategy): Promise<void> {
    if (this.uiState.isReadOnly) {
      this.patchStep(this.stepWriteId, PREVIEW_LOCKED_READONLY_MESSAGE, 'failed');
      await this.persistHistory();
      this.bumpRevisionMessages();
      return;
    }
    const files = normalizeSharedAssetPaths(
      await this.normalizeFilesForProject(this.uiState.pendingWriteFiles.slice())
    );
    this.uiState.pendingWriteFiles = [];
    this.uiState.showWritePermissionDialog = false;
    const msg = this.findStreamingAssistant();
    let writtenCount = 0;

    if (files.length === 0 || this.projectRoot.length === 0) {
      hilog.warn(DOMAIN, TAG, 'apply skipped files=%{public}d rootLen=%{public}d',
        files.length, this.projectRoot.length);
      if (msg !== null && msg.content.length === 0) {
        msg.content = '未能写入：项目未就绪';
      }
      this.patchStep(this.stepWriteId, '项目未就绪，无法写入', 'failed');
      await this.persistHistory();
      this.bumpRevisionMessages();
      return;
    }

    try {
      const result = await FileGenerationEngine.applyFiles(this.projectRoot, files, strategy);
      writtenCount = result.writtenPaths.length;
      hilog.info(DOMAIN, TAG, 'applied written=%{public}d skipped=%{public}d',
        result.writtenPaths.length, result.skippedPaths.length);
      for (let i = 0; i < result.writtenPaths.length; i++) {
        hilog.info(DOMAIN, TAG, 'written file: %{public}s', result.writtenPaths[i]);
      }
      for (let i = 0; i < result.skippedPaths.length; i++) {
        hilog.warn(DOMAIN, TAG, 'skipped file: %{public}s', result.skippedPaths[i]);
      }

      if (result.writtenPaths.length > 0 && ChatViewModel.countHtmlFiles(files) > 0) {
        const manifest = buildManifestFromFiles(
          files,
          extractRequestedPageCount(this.pendingOriginalUserMessage)
        );
        await savePageManifest(this.projectRoot, manifest);
      }

      await FileTreeViewModel.getInstance().reloadTreeFromDisk();

      const statusFiles = ChatViewModel.buildStatusFiles(files, result.writtenPaths);
      this.patchStep(
        this.stepWriteId,
        CodeParser.formatFileTypeStatus(statusFiles, result.writtenPaths),
        result.writtenPaths.length > 0 ? 'completed' : 'failed'
      );
      if (msg !== null) {
        msg.content = result.writtenPaths.length > 0 ?
          CodeParser.buildBriefSummary(statusFiles) :
          '文件已解析，但写入失败（路径无效或权限不足）';
      }
      const previewVm = PreviewViewModel.getInstance();
      const pageToPreview = ChatViewModel.resolveGeneratedPreviewPage(result.writtenPaths, result.firstHtmlPath);
      previewVm.openGeneratedPage(pageToPreview);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'apply files failed: %{public}d', err.code);
      this.patchStep(this.stepWriteId, '写入失败', 'failed');
      if (msg !== null) {
        msg.content = '写入项目文件失败，请重试。';
      }
    } finally {
      if (writtenCount > 0) {
        this.notifyFilesWritten(writtenCount);
      }
      await this.persistHistory();
      this.bumpRevisionMessages();
    }
  }

  private notifyFilesWritten(writtenCount: number): void {
    for (let i = 0; i < this.writeListeners.length; i++) {
      this.writeListeners[i](writtenCount);
    }
  }

  private async persistHistory(): Promise<void> {
    if (this.projectRoot.length === 0) {
      return;
    }
    const toSave: ChatMessage[] = [];
    for (let i = 0; i < this.uiState.messages.length; i++) {
      const msg = this.uiState.messages[i];
      if (!msg.isStreaming) {
        toSave.push(msg);
      }
    }
    try {
      await ChatHistoryService.save(this.projectRoot, toSave);
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'persist history failed');
    }
  }

  /** 流式输出时节流刷新步骤状态与 UI */
  private scheduleStreamUiBump(): void {
    this.maybeAnnounceGenerateFlow();
    if (this.streamUiBumpTimer !== -1) {
      this.streamUiBumpPending = true;
      return;
    }
    this.notifyUiListeners();
    this.streamUiBumpTimer = setTimeout(() => {
      this.streamUiBumpTimer = -1;
      if (this.streamUiBumpPending) {
        this.streamUiBumpPending = false;
        this.maybeAnnounceGenerateFlow();
        if (this.uiState.isStreaming) {
          this.refreshGenerationSteps();
        }
        this.notifyUiListeners();
      }
    }, ChatViewModel.STREAM_UI_BUMP_MS);
  }

  /** 首次检测到代码块时一次性展示生成步骤，避免流式阶段反复 parseWithFallback */
  private maybeAnnounceGenerateFlow(): void {
    if (this.isGenerateFlow || this.generateFlowAnnounced) {
      return;
    }
    const combined = CodeParser.mergeBuffers(this.streamingRawText, this.streamingThinkingText);
    if (!this.looksLikeGenerateBuffer(combined)) {
      return;
    }
    this.generateFlowAnnounced = true;
    this.isGenerateFlow = true;
    const assistant = this.findStreamingAssistant();
    if (assistant !== null) {
      assistant.content = '';
    }
    this.patchStep(this.stepAnalyzeId, '已理解需求', 'completed');
    if (this.stepGenerateId.length === 0) {
      this.stepGenerateId = this.insertStepBeforeAssistant('生成代码', '正在生成…', 'running');
    }
    this.bumpRevision();
  }

  private flushStreamUiBump(): void {
    this.clearStreamUiBumpTimer();
    if (this.uiState.isStreaming) {
      this.refreshGenerationSteps();
    }
    this.bumpRevision();
  }

  private clearStreamUiBumpTimer(): void {
    if (this.streamUiBumpTimer !== -1) {
      clearTimeout(this.streamUiBumpTimer);
      this.streamUiBumpTimer = -1;
    }
    this.streamUiBumpPending = false;
  }

  private bumpRevision(): void {
    this.uiState.revision++;
    this.notifyUiListeners();
  }

  private static isExplicitGenerationRequest(text: string): boolean {
    return /生成|创建|制作|新建|搭建|编写|实现|设计|做一个|出一个|写一个|页面|网页|原型|PPT|课件|幻灯片|演示|build|create|generate|implement|make|design/i.test(text);
  }

  private static hasGeneratedHtml(files: ParsedFileEntry[]): boolean {
    return ChatViewModel.hasGeneratedExt(files, '.html') || ChatViewModel.hasGeneratedExt(files, '.htm');
  }

  private static countHtmlFiles(files: ParsedFileEntry[]): number {
    let count = 0;
    for (let i = 0; i < files.length; i++) {
      if (/\.html?$/i.test(files[i].relativePath)) {
        count++;
      }
    }
    return count;
  }

  private static hasGeneratedExt(files: ParsedFileEntry[], ext: string): boolean {
    for (let i = 0; i < files.length; i++) {
      if (files[i].relativePath.toLowerCase().endsWith(ext)) {
        return true;
      }
    }
    return false;
  }

  private static buildStatusFiles(files: ParsedFileEntry[], writtenPaths: string[]): ParsedFileEntry[] {
    const statusFiles: ParsedFileEntry[] = [];
    const seen = new Set<string>();
    for (let i = 0; i < files.length; i++) {
      const path = files[i].relativePath;
      if (!seen.has(path)) {
        seen.add(path);
        statusFiles.push(files[i]);
      }
    }
    for (let i = 0; i < writtenPaths.length; i++) {
      const path = writtenPaths[i];
      if (!seen.has(path)) {
        seen.add(path);
        statusFiles.push(new ParsedFileEntry(path, ''));
      }
    }
    return statusFiles;
  }

  private static resolveGeneratedPreviewPage(writtenPaths: string[], firstHtmlPath: string): string {
    for (let i = 0; i < writtenPaths.length; i++) {
      if (ChatViewModel.stripQueryHash(writtenPaths[i]).toLowerCase() === 'index.html') {
        return writtenPaths[i];
      }
    }
    if (firstHtmlPath.length > 0) {
      return firstHtmlPath;
    }
    for (let i = 0; i < writtenPaths.length; i++) {
      const cleanPath = ChatViewModel.stripQueryHash(writtenPaths[i]).toLowerCase();
      if (cleanPath.endsWith('.html') || cleanPath.endsWith('.htm')) {
        return writtenPaths[i];
      }
    }
    return 'index.html';
  }

  private static stripQueryHash(path: string): string {
    let result = path;
    const hashIdx = result.indexOf('#');
    if (hashIdx >= 0) {
      result = result.substring(0, hashIdx);
    }
    const queryIdx = result.indexOf('?');
    if (queryIdx >= 0) {
      result = result.substring(0, queryIdx);
    }
    return result;
  }

  private notifyUiListeners(): void {
    for (let i = 0; i < this.uiListeners.length; i++) {
      this.uiListeners[i]();
    }
  }
}
