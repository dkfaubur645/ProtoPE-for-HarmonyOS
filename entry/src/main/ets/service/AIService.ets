import { http } from '@kit.NetworkKit';
import { util } from '@kit.ArkTS';
import { BusinessError } from '@kit.BasicServicesKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { findProviderPreset } from '../common/shared/aiProviderPresets';
import { AIConfig, ConnectionTestResult } from '../model/AIConfigTypes';
import { AIStreamChunk, LLMMessage } from '../model/ChatTypes';

const TAG: string = 'AIService';
const DOMAIN: number = 0x0000;
const HTTP_TIMEOUT_MS: number = 120000;

export interface AIStreamCallbacks {
  onChunk: (chunk: AIStreamChunk) => void;
  onEnd: (fullText: string, truncated?: boolean) => void;
  onError: (message: string) => void;
}

export class AICompleteResult {
  fullText: string = '';
  truncated: boolean = false;
}

class ChatRequestRecord {
  model: string = '';
  messages: LLMMessageRecord[] = [];
  stream: boolean = true;
}

class LLMMessageRecord {
  role: string = '';
  content: string = '';
}

function readStreamDelta(delta: Record<string, Object>, key: string): string {
  const value = delta[key];
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'string') {
    return value;
  }
  return String(value);
}

/** AI 连通性测试与流式对话（OpenAI 兼容 SSE） */
export class AIService {
  private static activeSession: AIChatSession | null = null;

  static async testConnection(config: AIConfig, apiKey: string): Promise<ConnectionTestResult> {
    const preset = findProviderPreset(config.providerId);
    const requiresKey = preset !== null ? preset.requiresApiKey : true;
    if (requiresKey && apiKey.length === 0) {
      return new ConnectionTestResult(false, '请先填写 API Key');
    }
    const baseUrl = AIService.normalizeBaseUrl(config.baseUrl);
    if (baseUrl.length === 0) {
      return new ConnectionTestResult(false, 'Base URL 不能为空');
    }

    let testUrl = `${baseUrl}/models`;
    if (config.providerId === 'ollama') {
      testUrl = `${AIService.normalizeOllamaRoot(config.baseUrl)}/api/tags`;
    }

    const client = http.createHttp();
    try {
      let response: http.HttpResponse;
      if (apiKey.length > 0 && config.providerId !== 'ollama') {
        response = await client.request(testUrl, {
          method: http.RequestMethod.GET,
          header: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          connectTimeout: HTTP_TIMEOUT_MS,
          readTimeout: HTTP_TIMEOUT_MS,
          expectDataType: http.HttpDataType.STRING
        });
      } else {
        response = await client.request(testUrl, {
          method: http.RequestMethod.GET,
          header: {
            'Content-Type': 'application/json'
          },
          connectTimeout: HTTP_TIMEOUT_MS,
          readTimeout: HTTP_TIMEOUT_MS,
          expectDataType: http.HttpDataType.STRING
        });
      }
      const code = response.responseCode;
      if (code >= 200 && code < 300) {
        return new ConnectionTestResult(true, '连接成功');
      }
      hilog.warn(DOMAIN, TAG, 'test connection http code: %{public}d', code);
      return new ConnectionTestResult(false, `连接失败（HTTP ${code}）`);
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'testConnection failed: %{public}d', err.code);
      return new ConnectionTestResult(false, `连接失败（${err.code}）`);
    } finally {
      client.destroy();
    }
  }

  /** 发起流式对话；重复调用会先 abort 上一次 */
  static startChat(
    config: AIConfig,
    apiKey: string,
    messages: LLMMessage[],
    callbacks: AIStreamCallbacks
  ): void {
    AIService.abort();
    const session = new AIChatSession(config, apiKey, messages, callbacks);
    AIService.activeSession = session;
    session.start();
  }

  /** 非流式单次对话（多智能体编排分轮调用） */
  static async completeChat(
    config: AIConfig,
    apiKey: string,
    messages: LLMMessage[]
  ): Promise<AICompleteResult> {
    const result = new AICompleteResult();
    const baseUrl = AIService.normalizeBaseUrl(config.baseUrl);
    if (baseUrl.length === 0 || config.modelId.length === 0) {
      throw new Error('请先在设置中配置模型');
    }
    const url = `${baseUrl}/chat/completions`;
    const bodyJson = AIService.buildRequestJsonBody(config.modelId, messages, false);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };
    if (apiKey.length > 0 && config.providerId !== 'ollama') {
      headers['Authorization'] = `Bearer ${apiKey}`;
    }
    const client = http.createHttp();
    try {
      const response = await client.request(url, {
        method: http.RequestMethod.POST,
        header: headers,
        extraData: bodyJson,
        connectTimeout: HTTP_TIMEOUT_MS,
        readTimeout: HTTP_TIMEOUT_MS,
        expectDataType: http.HttpDataType.STRING
      });
      const code = response.responseCode;
      if (code < 200 || code >= 300) {
        throw new Error(`请求失败（HTTP ${code}）`);
      }
      const raw = typeof response.result === 'string' ? response.result : String(response.result);
      const obj = JSON.parse(raw) as Record<string, Object>;
      const choices = obj['choices'];
      if (Array.isArray(choices) && choices.length > 0) {
        const choice = choices[0] as Record<string, Object>;
        const message = choice['message'] as Record<string, Object> | undefined;
        if (message !== undefined) {
          const content = message['content'];
          if (typeof content === 'string') {
            result.fullText = content;
          }
        }
        const finishReason = choice['finish_reason'];
        if (typeof finishReason === 'string' &&
          (finishReason === 'length' || finishReason === 'max_tokens')) {
          result.truncated = true;
        }
      }
      return result;
    } finally {
      client.destroy();
    }
  }

  static buildRequestJsonBody(modelId: string, messages: LLMMessage[], stream: boolean): string {
    const record = new ChatRequestRecord();
    record.model = modelId;
    record.stream = stream;
    for (let i = 0; i < messages.length; i++) {
      const src = messages[i];
      const item = new LLMMessageRecord();
      item.role = src.role;
      item.content = src.content;
      record.messages.push(item);
    }
    return JSON.stringify(record);
  }

  /** 中断当前流式对话 */
  static abort(): void {
    const session = AIService.activeSession;
    AIService.activeSession = null;
    if (session !== null) {
      session.abortInternal();
    }
  }

  static notifySessionEnded(session: AIChatSession): void {
    if (AIService.activeSession === session) {
      AIService.activeSession = null;
    }
  }

  static normalizeBaseUrl(raw: string): string {
    let url = raw.trim();
    while (url.endsWith('/')) {
      url = url.substring(0, url.length - 1);
    }
    return url;
  }

  private static normalizeOllamaRoot(raw: string): string {
    let url = raw.trim();
    while (url.endsWith('/')) {
      url = url.substring(0, url.length - 1);
    }
    if (url.endsWith('/v1')) {
      url = url.substring(0, url.length - 3);
    }
    return url;
  }
}

class AIChatSession {
  private readonly config: AIConfig;
  private readonly apiKey: string;
  private readonly messages: LLMMessage[];
  private readonly callbacks: AIStreamCallbacks;
  private httpRequest: http.HttpRequest | null = null;
  private aborted: boolean = false;
  private completed: boolean = false;
  private truncated: boolean = false;
  private sseBuffer: string = '';
  private fullText: string = '';
  private decoder: util.TextDecoder = util.TextDecoder.create('utf-8', { ignoreBOM: true });

  constructor(
    config: AIConfig,
    apiKey: string,
    messages: LLMMessage[],
    callbacks: AIStreamCallbacks
  ) {
    this.config = config;
    this.apiKey = apiKey;
    this.messages = messages;
    this.callbacks = callbacks;
  }

  start(): void {
    try {
      const baseUrl = AIService.normalizeBaseUrl(this.config.baseUrl);
      if (baseUrl.length === 0 || this.config.modelId.length === 0) {
        this.callbacks.onError('请先在设置中配置模型');
        return;
      }

      const url = `${baseUrl}/chat/completions`;
      const bodyJson = this.buildRequestJson(this.config.modelId, this.messages);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream'
      };
      if (this.apiKey.length > 0 && this.config.providerId !== 'ollama') {
        headers['Authorization'] = `Bearer ${this.apiKey}`;
      }

      this.httpRequest = http.createHttp();
      const req = this.httpRequest;
      req.on('dataReceive', (data: ArrayBuffer) => {
        if (this.aborted) {
          return;
        }
        const chunkText = this.decoder.decodeToString(new Uint8Array(data), { stream: true });
        this.processSseChunk(chunkText);
      });
      req.on('dataEnd', () => {
        if (this.aborted) {
          return;
        }
        this.finishSuccess();
      });

      req.requestInStream(url, {
        method: http.RequestMethod.POST,
        header: headers,
        extraData: bodyJson,
        connectTimeout: HTTP_TIMEOUT_MS,
        readTimeout: HTTP_TIMEOUT_MS
      }).then((code: number) => {
        if (this.aborted || this.completed) {
          return;
        }
        if (code < 200 || code >= 300) {
          this.finishError(`请求失败（HTTP ${code}）`);
        }
      }).catch((error: BusinessError) => {
        if (this.aborted || this.completed) {
          return;
        }
        hilog.error(DOMAIN, TAG, 'requestInStream failed: %{public}d', error.code);
        this.finishError(`网络错误（${error.code}）`);
      });
    } catch (error) {
      const err = error as BusinessError;
      hilog.error(DOMAIN, TAG, 'start chat session failed: %{public}d', err.code);
      this.finishError(`发起对话失败（${err.code}）`);
    }
  }

  private buildRequestJson(modelId: string, messages: LLMMessage[]): string {
    return AIService.buildRequestJsonBody(modelId, messages, true);
  }

  private finishSuccess(): void {
    if (this.completed || this.aborted) {
      return;
    }
    this.completed = true;
    this.cleanup();
    this.callbacks.onEnd(this.fullText, this.truncated);
  }

  private finishError(message: string): void {
    if (this.completed || this.aborted) {
      return;
    }
    this.completed = true;
    this.cleanup();
    this.callbacks.onError(message);
  }

  abortInternal(): void {
    this.aborted = true;
    this.cleanup();
  }

  private cleanup(): void {
    if (this.httpRequest !== null) {
      try {
        this.httpRequest.off('dataReceive');
        this.httpRequest.off('dataEnd');
        this.httpRequest.destroy();
      } catch (_e) {
        // ignore destroy errors
      }
      this.httpRequest = null;
    }
    AIService.notifySessionEnded(this);
  }

  private processSseChunk(chunkText: string): void {
    this.sseBuffer += chunkText;
    const lines = this.sseBuffer.split('\n');
    this.sseBuffer = lines.length > 0 ? lines[lines.length - 1] : '';
    for (let i = 0; i < lines.length - 1; i++) {
      this.parseSseLine(lines[i]);
    }
  }

  private parseSseLine(line: string): void {
    const trimmed = line.trim();
    if (trimmed.length === 0 || !trimmed.startsWith('data:')) {
      return;
    }
    const payload = trimmed.substring(5).trim();
    if (payload === '[DONE]') {
      this.finishSuccess();
      return;
    }
    try {
      const obj = JSON.parse(payload) as Record<string, Object>;
      const choices = obj['choices'];
      if (!Array.isArray(choices) || choices.length === 0) {
        return;
      }
      const choice = choices[0] as Record<string, Object>;
      const finishReason = choice['finish_reason'];
      if (typeof finishReason === 'string' &&
        (finishReason === 'length' || finishReason === 'max_tokens')) {
        this.truncated = true;
      }
      const delta = choice['delta'] as Record<string, Object> | undefined;
      if (delta === undefined) {
        return;
      }
      let contentDelta = readStreamDelta(delta, 'content');
      let thinkingDelta = readStreamDelta(delta, 'reasoning_content');
      if (thinkingDelta.length === 0) {
        thinkingDelta = readStreamDelta(delta, 'reasoning');
      }
      if (thinkingDelta.length === 0) {
        thinkingDelta = readStreamDelta(delta, 'thinking');
      }
      if (contentDelta.length === 0 && thinkingDelta.length === 0) {
        return;
      }
      this.fullText += contentDelta;
      this.callbacks.onChunk(new AIStreamChunk(contentDelta, thinkingDelta));
    } catch (_e) {
      // 忽略不完整 JSON 行
    }
  }
}
