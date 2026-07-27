import { ExpertChatMessage } from '../model/ExpertTypes';
import { ChatStepBubble } from './ChatStepBubble';
import { ExpertMarkdownView } from './ExpertMarkdownView';
import { ExpertStreamingText } from './ExpertStreamingText';
import { IconButton } from './IconButton';

const USER_BUBBLE_MAX_WIDTH: string = '85%';
const ASSISTANT_BUBBLE_WIDTH: string = '92%';
const BUBBLE_HORIZONTAL_INSET: number = 48;
const EXPERT_BUBBLE_HORIZONTAL_PADDING: number = 16;
const EXPERT_BUBBLE_VERTICAL_PADDING: number = 9;
const ACTION_ICON_SIZE: number = 14;
const ACTION_BUTTON_SIZE: number = 24;
const USER_BUBBLE_FONT_SIZE: number = 15;
const USER_BUBBLE_LINE_HEIGHT: number = 22;

/** 专家对话消息气泡（流式纯文本 + 完成后 Markdown） */
@Component
export struct ExpertChatMessageBubble {
  @Prop message: ExpertChatMessage = new ExpertChatMessage('', 'user', '');
  @Prop streamContent: string = '';
  @Prop streamActive: boolean = false;
  onCopy: (content: string) => void = (_content: string) => {
  };
  onDownload: (content: string) => void = (_content: string) => {
  };
  onDelete: (messageId: string) => void = (_messageId: string) => {
  };
  onToggleStepDetail: (messageId: string) => void = (_messageId: string) => {
  };

  @Builder
  AssistantActionBar() {
    if (!this.streamActive && this.streamContent.trim().length > 0) {
      Row({ space: 2 }) {
        IconButton({
          icon: $r('app.media.rectangle_on_rectangle'),
          iconSize: ACTION_ICON_SIZE,
          buttonSize: ACTION_BUTTON_SIZE,
          isMuted: true,
          accessibilityLabel: $r('app.string.expert_message_copy'),
          action: () => {
            this.onCopy(this.streamContent);
          }
        })
        IconButton({
          icon: $r('app.media.arrow_down_circle'),
          iconSize: ACTION_ICON_SIZE,
          buttonSize: ACTION_BUTTON_SIZE,
          isMuted: true,
          accessibilityLabel: $r('app.string.expert_message_download'),
          action: () => {
            this.onDownload(this.streamContent);
          }
        })
        IconButton({
          icon: $r('app.media.trash'),
          iconSize: ACTION_ICON_SIZE,
          buttonSize: ACTION_BUTTON_SIZE,
          isMuted: true,
          accessibilityLabel: $r('app.string.expert_message_delete'),
          action: () => {
            this.onDelete(this.message.id);
          }
        })
      }
      .margin({ top: 6 })
    }
  }

  @Builder
  UserBubbleCard() {
    Column() {
      Text(this.streamContent.length > 0 ? this.streamContent : ' ')
        .fontSize(USER_BUBBLE_FONT_SIZE)
        .fontColor(Color.White)
        .lineHeight(USER_BUBBLE_LINE_HEIGHT)
        .maxLines(999)
        .constraintSize({ maxWidth: '100%' })
        .wordBreak(WordBreak.BREAK_ALL)
        .textAlign(TextAlign.Start)
        .copyOption(CopyOptions.LocalDevice)
    }
    .alignItems(HorizontalAlign.Start)
    .padding({
      left: EXPERT_BUBBLE_HORIZONTAL_PADDING,
      right: EXPERT_BUBBLE_HORIZONTAL_PADDING,
      top: EXPERT_BUBBLE_VERTICAL_PADDING,
      bottom: EXPERT_BUBBLE_VERTICAL_PADDING
    })
    .backgroundColor($r('app.color.accent'))
    .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 16, bottomRight: 6 })
    .constraintSize({ maxWidth: USER_BUBBLE_MAX_WIDTH })
    .flexShrink(1)
  }

  @Builder
  AssistantBubbleCard() {
    Column({ space: 4 }) {
      if (this.streamActive) {
        ExpertStreamingText({ text: this.streamContent })
      } else if (this.streamContent.trim().length > 0) {
        ExpertMarkdownView({ content: this.streamContent })
      }
      if (this.streamActive) {
        Row({ space: 8 }) {
          LoadingProgress()
            .width(14)
            .height(14)
            .color($r('app.color.accent'))
        }
        .alignItems(VerticalAlign.Center)
      }
      this.AssistantActionBar()
    }
    .width(ASSISTANT_BUBBLE_WIDTH)
    .alignItems(HorizontalAlign.Start)
    .alignSelf(ItemAlign.Start)
    .padding({
      left: EXPERT_BUBBLE_HORIZONTAL_PADDING,
      right: EXPERT_BUBBLE_HORIZONTAL_PADDING,
      top: EXPERT_BUBBLE_VERTICAL_PADDING,
      bottom: EXPERT_BUBBLE_VERTICAL_PADDING
    })
    .backgroundColor($r('app.color.card_background'))
    .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 6, bottomRight: 16 })
    .border({ width: 1, color: $r('app.color.divider') })
  }

  build() {
    if (this.message.kind === 'step') {
      ChatStepBubble({
        label: this.message.stepInfo.label,
        detail: this.message.stepInfo.detail,
        status: this.message.stepInfo.status,
        detailVisible: this.message.stepInfo.detailVisible,
        onToggleDetail: () => {
          this.onToggleStepDetail(this.message.id);
        }
      })
    } else if (this.message.role === 'user') {
      Row() {
        this.UserBubbleCard()
      }
      .width('100%')
      .justifyContent(FlexAlign.End)
      .padding({
        left: BUBBLE_HORIZONTAL_INSET,
        right: 12,
        top: 4,
        bottom: 4
      })
    } else {
      Row() {
        this.AssistantBubbleCard()
      }
      .width('100%')
      .justifyContent(FlexAlign.Start)
      .alignItems(VerticalAlign.Top)
      .padding({
        left: 12,
        right: BUBBLE_HORIZONTAL_INSET,
        top: 4,
        bottom: 4
      })
    }
  }
}
