import { ExpertChatMessage, ExpertProfile } from '../model/ExpertTypes';
import { ExpertChatInputArea } from './ExpertChatInputArea';
import { ExpertChatMessageList } from './ExpertChatMessageList';

const EXPERT_CHAT_CONTENT_WIDTH_RATIO: number = 0.6;

/** 专家对话主区域：消息列表 + 输入区（独立子组件，流式时不联动重绘） */
@Component
export struct ExpertChatPanel {
  @Prop messages: ExpertChatMessage[] = [];
  @Prop experts: ExpertProfile[] = [];
  @Prop isStreaming: boolean = false;
  @Prop webSearchEnabled: boolean = false;
  @Prop refreshKey: number = 0;
  @Prop streamRevision: number = 0;
  @Prop streamTailLength: number = 0;
  @Prop inputDraftProp: string = '';
  onInputChange: (value: string) => void = (_value: string) => {
  };
  onWebSearchToggle: (enabled: boolean) => void = (_enabled: boolean) => {
  };
  onSend: (text: string) => Promise<void> = (_text: string): Promise<void> => Promise.resolve();
  onAbort: () => void = () => {
  };
  onError: (message: string) => void = (_message: string) => {
  };
  onCopy: (content: string) => void = (_content: string) => {
  };
  onDownload: (content: string) => void = (_content: string) => {
  };
  onDelete: (messageId: string) => void = (_messageId: string) => {
  };
  onToggleStepDetail: (messageId: string) => void = (_messageId: string) => {
  };

  build() {
    Column() {
      ExpertChatMessageList({
        messages: this.messages,
        isStreaming: this.isStreaming,
        refreshKey: this.refreshKey,
        streamRevision: this.streamRevision,
        streamTailLength: this.streamTailLength,
        onCopy: (content: string) => {
          this.onCopy(content);
        },
        onDownload: (content: string) => {
          this.onDownload(content);
        },
        onDelete: (messageId: string) => {
          this.onDelete(messageId);
        },
        onToggleStepDetail: (messageId: string) => {
          this.onToggleStepDetail(messageId);
        }
      })
        .layoutWeight(1)
        .width('100%')

      ExpertChatInputArea({
        experts: this.experts,
        isStreaming: this.isStreaming,
        webSearchEnabled: this.webSearchEnabled,
        inputDraftProp: this.inputDraftProp,
        onInputChange: (value: string) => {
          this.onInputChange(value);
        },
        onWebSearchToggle: (enabled: boolean) => {
          this.onWebSearchToggle(enabled);
        },
        onSend: (text: string): Promise<void> => {
          return this.onSend(text);
        },
        onAbort: () => {
          this.onAbort();
        },
        onError: (message: string) => {
          this.onError(message);
        }
      })
    }
    .width(`${EXPERT_CHAT_CONTENT_WIDTH_RATIO * 100}%`)
    .height('100%')
    .backgroundColor($r('app.color.page_background'))
  }
}
