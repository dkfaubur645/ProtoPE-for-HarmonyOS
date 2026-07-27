import { ChatMessage } from '../model/ChatTypes';
import { ChatViewModel } from '../viewmodel/ChatViewModel';
import { ChatThinkingBubble } from './ChatThinkingBubble';
import { ChatStepBubble } from './ChatStepBubble';
import { ChatPlanConfirmBubble } from './ChatPlanConfirmBubble';
import { ChatStreamingText } from './ChatStreamingText';

const CHAT_BUBBLE_MAX_WIDTH: string = '92%';
const CHAT_BUBBLE_HORIZONTAL_PADDING: number = 16;
const CHAT_BUBBLE_VERTICAL_PADDING: number = 9;
const USER_BUBBLE_LEFT_INSET: number = 48;
const USER_BUBBLE_RIGHT_INSET: number = 12;
const ASSISTANT_BUBBLE_LEFT_INSET: number = 12;
const ASSISTANT_BUBBLE_RIGHT_INSET: number = 48;

/** 主对话消息列表（与输入区分离，避免流式刷新导致输入框闪烁） */
@Component
export struct ChatMessageList {
  @Prop @Watch('handleMessagesChange') messages: ChatMessage[] = [];
  @Prop isStreaming: boolean = false;
  @Prop refreshKey: number = 0;
  @Prop stepRevision: number = 0;
  @Prop @Watch('handleStreamTailChange') streamTailLength: number = 0;
  onConfirmPlan: (messageId: string) => void = (_messageId: string) => {
  };
  onCancelPlan: (messageId: string) => void = (_messageId: string) => {
  };
  private chatVm: ChatViewModel = ChatViewModel.getInstance();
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

  private resolveContent(msg: ChatMessage): string {
    if (msg.kind === 'clarify-confirm') {
      return '需求还不够明确，请在下方追问卡片中选择方案，确认后将一次性完整生成。';
    }
    if (this.isStreaming && msg.isStreaming) {
      return this.chatVm.getMessageContent(msg.id);
    }
    return msg.content;
  }

  @Builder
  UserBubbleCard(msg: ChatMessage) {
    Row() {
      Column() {
        Text(msg.content)
          .fontSize(13)
          .fontColor(Color.White)
          .lineHeight(20)
          .maxLines(999)
          .constraintSize({ maxWidth: '100%' })
          .wordBreak(WordBreak.BREAK_ALL)
          .textAlign(TextAlign.Start)
      }
      .alignItems(HorizontalAlign.Start)
      .padding({
        left: CHAT_BUBBLE_HORIZONTAL_PADDING,
        right: CHAT_BUBBLE_HORIZONTAL_PADDING,
        top: CHAT_BUBBLE_VERTICAL_PADDING,
        bottom: CHAT_BUBBLE_VERTICAL_PADDING
      })
      .backgroundColor($r('app.color.accent'))
      .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 16, bottomRight: 6 })
      .constraintSize({ maxWidth: CHAT_BUBBLE_MAX_WIDTH })
      .flexShrink(1)
    }
    .width('100%')
    .justifyContent(FlexAlign.End)
    .padding({
      left: USER_BUBBLE_LEFT_INSET,
      right: USER_BUBBLE_RIGHT_INSET,
      top: 4,
      bottom: 4
    })
  }

  @Builder
  AssistantBubble(msg: ChatMessage) {
    Row() {
      Column() {
        if (msg.isStreaming && this.isStreaming) {
          ChatStreamingText({ text: this.resolveContent(msg) })
        } else {
          Text(this.resolveContent(msg))
            .fontSize(13)
            .fontColor($r('app.color.primary_text'))
            .lineHeight(20)
            .maxLines(999)
            .constraintSize({ maxWidth: '100%' })
            .wordBreak(WordBreak.BREAK_ALL)
            .textAlign(TextAlign.Start)
        }
      }
      .alignItems(HorizontalAlign.Start)
      .padding({
        left: CHAT_BUBBLE_HORIZONTAL_PADDING,
        right: CHAT_BUBBLE_HORIZONTAL_PADDING,
        top: CHAT_BUBBLE_VERTICAL_PADDING,
        bottom: CHAT_BUBBLE_VERTICAL_PADDING
      })
      .backgroundColor($r('app.color.card_background'))
      .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 6, bottomRight: 16 })
      .border({ width: 1, color: $r('app.color.divider') })
      .constraintSize({ maxWidth: CHAT_BUBBLE_MAX_WIDTH })
      .flexShrink(1)
    }
    .width('100%')
    .justifyContent(FlexAlign.Start)
    .padding({
      left: ASSISTANT_BUBBLE_LEFT_INSET,
      right: ASSISTANT_BUBBLE_RIGHT_INSET,
      top: 4,
      bottom: 4
    })
  }

  @Builder
  MessageRow(msg: ChatMessage) {
    if (msg.kind === 'thinking') {
      ChatThinkingBubble({
        content: this.resolveContent(msg),
        isStreaming: msg.isStreaming && this.isStreaming,
        refreshKey: this.refreshKey
      })
    } else if (msg.kind === 'step') {
      ChatStepBubble({
        label: this.chatVm.getStepLabel(msg.id),
        detail: this.chatVm.getStepDetail(msg.id),
        status: this.chatVm.getStepStatus(msg.id),
        detailVisible: this.chatVm.getStepDetailVisible(msg.id),
        onToggleDetail: () => {
          this.chatVm.toggleStepDetailExpanded(msg.id);
        }
      })
    } else if (msg.kind === 'plan-confirm') {
      ChatPlanConfirmBubble({
        message: msg,
        onConfirm: (messageId: string) => {
          this.onConfirmPlan(messageId);
        },
        onCancel: (messageId: string) => {
          this.onCancelPlan(messageId);
        }
      })
    } else if (msg.kind === 'clarify-confirm') {
      this.AssistantBubble(msg)
    } else if (msg.kind === 'tasks') {
      ChatStepBubble({
        label: '任务进度',
        detail: msg.content,
        status: 'completed'
      })
    } else if (msg.role === 'user') {
      this.UserBubbleCard(msg)
    } else {
      if (msg.thinkingContent.length > 0) {
        ChatThinkingBubble({
          content: msg.thinkingContent,
          isStreaming: false,
          refreshKey: this.refreshKey
        })
      }
      if (this.resolveContent(msg).length > 0 || (msg.isStreaming && this.isStreaming)) {
        this.AssistantBubble(msg)
      }
    }
  }

  @Builder
  StreamingFooter() {
    if (this.isStreaming) {
      Row({ space: 8 }) {
        LoadingProgress()
          .width(14)
          .height(14)
          .color($r('app.color.accent'))
        Text($r('app.string.chat_generating'))
          .fontSize(10)
          .fontColor($r('app.color.secondary_text'))
      }
      .width('100%')
      .padding({ left: 4, top: 4, bottom: 4 })
    }
  }

  build() {
    if (this.messages.length === 0) {
      Column({ space: 8 }) {
        Text($r('app.string.chat_empty_title'))
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
        Text($r('app.string.chat_empty_hint'))
          .fontSize(13)
          .fontColor($r('app.color.secondary_text'))
          .textAlign(TextAlign.Center)
      }
      .layoutWeight(1)
      .width('100%')
      .justifyContent(FlexAlign.Center)
      .alignItems(HorizontalAlign.Center)
      .padding(24)
      .hitTestBehavior(HitTestMode.None)
    } else {
      Scroll(this.scroller) {
        Column({ space: 10 }) {
            ForEach(this.messages, (msg: ChatMessage) => {
              this.MessageRow(msg)
            }, (msg: ChatMessage) => {
              const detailFlag = msg.kind === 'step' ? (msg.stepInfo.detailVisible ? 1 : 0) : 0;
              return `${msg.id}-${this.refreshKey}-${this.stepRevision}-${detailFlag}`;
            })

          this.StreamingFooter()
        }
        .width('100%')
        .padding({ left: 12, right: 12, top: 12, bottom: 12 })
      }
      .layoutWeight(1)
      .width('100%')
      .scrollBar(BarState.Auto)
      .edgeEffect(EdgeEffect.Spring)
      .onAppear(() => {
        this.scrollToBottom(false);
      })
    }
  }
}
