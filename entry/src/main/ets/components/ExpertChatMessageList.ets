import { ExpertChatMessage } from '../model/ExpertTypes';
import { ExpertChatMessageBubble } from './ExpertChatMessageBubble';

/** 专家对话消息列表（与输入区分离，避免流式刷新导致输入框闪烁） */
@Component
export struct ExpertChatMessageList {
  @Prop @Watch('handleMessagesChange') messages: ExpertChatMessage[] = [];
  @Prop isStreaming: boolean = false;
  @Prop refreshKey: number = 0;
  @Prop streamRevision: number = 0;
  @Prop @Watch('handleStreamTailChange') streamTailLength: number = 0;
  onCopy: (content: string) => void = (_content: string) => {
  };
  onDownload: (content: string) => void = (_content: string) => {
  };
  onDelete: (messageId: string) => void = (_messageId: string) => {
  };
  onToggleStepDetail: (messageId: string) => void = (_messageId: string) => {
  };

  private scroller: Scroller = new Scroller();
  private lastMessageCount: number = 0;
  private lastStreamTailLength: number = 0;
  private scrollThrottleTimer: number = -1;

  aboutToAppear(): void {
    this.lastMessageCount = this.messages.length;
    this.lastStreamTailLength = this.streamTailLength;
    this.scrollToBottom(false);
  }

  private handleMessagesChange(): void {
    if (this.messages.length !== this.lastMessageCount) {
      this.lastMessageCount = this.messages.length;
      this.scrollToBottom(false);
    }
  }

  private handleStreamTailChange(): void {
    if (!this.isStreaming) {
      return;
    }
    if (this.streamTailLength === this.lastStreamTailLength) {
      return;
    }
    this.lastStreamTailLength = this.streamTailLength;
    this.scrollToBottom(true);
  }

  private scrollToBottom(throttle: boolean): void {
    if (throttle) {
      if (this.scrollThrottleTimer >= 0) {
        return;
      }
      this.scrollThrottleTimer = setTimeout(() => {
        this.scrollThrottleTimer = -1;
        this.scroller.scrollEdge(Edge.Bottom);
      }, 120);
      return;
    }
    setTimeout(() => {
      this.scroller.scrollEdge(Edge.Bottom);
    }, 50);
  }

  build() {
    if (this.messages.length === 0) {
      Column({ space: 8 }) {
        Text($r('app.string.expert_empty_title'))
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
        Text($r('app.string.expert_empty_hint'))
          .fontSize(13)
          .fontColor($r('app.color.secondary_text'))
          .textAlign(TextAlign.Center)
      }
      .layoutWeight(1)
      .width('100%')
      .justifyContent(FlexAlign.Center)
      .alignItems(HorizontalAlign.Center)
      .padding(24)
    } else {
      Scroll(this.scroller) {
        Column({ space: 8 }) {
          ForEach(this.messages, (message: ExpertChatMessage) => {
            ExpertChatMessageBubble({
              message: message,
              streamContent: message.content,
              streamActive: message.isStreaming,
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
          }, (message: ExpertChatMessage) => {
            const detailFlag = message.kind === 'step' ?
              (message.stepInfo.detailVisible ? 1 : 0) : 0;
            return `${message.id}-${this.streamTailLength}-${this.refreshKey}-${this.streamRevision}-${detailFlag}`;
          })
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding({ left: 12, right: 12, top: 12, bottom: 12 })
      }
      .layoutWeight(1)
      .width('100%')
      .align(Alignment.Top)
      .scrollBar(BarState.Auto)
    }
  }
}
