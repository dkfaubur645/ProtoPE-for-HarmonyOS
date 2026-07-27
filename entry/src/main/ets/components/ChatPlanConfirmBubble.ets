import { ChatMessage, PlanConfirmTaskItem } from '../model/ChatTypes';

const PLAN_BUBBLE_MAX_WIDTH: string = '92%';
const PLAN_BUBBLE_LEFT_INSET: number = 12;
const PLAN_BUBBLE_RIGHT_INSET: number = 48;

/** PlanConfirm 气泡：展示需求/任务列表 + 确认/取消（spec §11.3） */
@Component
export struct ChatPlanConfirmBubble {
  @Prop message: ChatMessage = new ChatMessage('', 'assistant', '');
  onConfirm: (messageId: string) => void = (_messageId: string) => {
  };
  onCancel: (messageId: string) => void = (_messageId: string) => {
  };

  @Builder
  NumberedListItem(index: number, text: string) {
    Row({ space: 6 }) {
      Text(`${index + 1}.`)
        .fontSize(12)
        .fontColor($r('app.color.primary_text'))
        .flexShrink(0)
      Text(text)
        .fontSize(12)
        .fontColor($r('app.color.primary_text'))
        .layoutWeight(1)
        .flexShrink(1)
        .wordBreak(WordBreak.BREAK_WORD)
    }
    .width('100%')
    .alignItems(VerticalAlign.Top)
  }

  build() {
    Row() {
      Column({ space: 10 }) {
        Text($r('app.string.chat_plan_confirm_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .wordBreak(WordBreak.BREAK_WORD)

        if (this.message.content.length > 0) {
          Text(this.message.content)
            .fontSize(13)
            .fontColor($r('app.color.primary_text'))
            .lineHeight(20)
            .width('100%')
            .wordBreak(WordBreak.BREAK_WORD)
        }

        if (this.message.planRequirements.length > 0) {
          Text($r('app.string.chat_plan_requirements'))
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
          ForEach(this.message.planRequirements, (item: string, index: number) => {
            this.NumberedListItem(index, item)
          }, (item: string, index: number) => `${index}-${item}`)
        }

        if (this.message.planTasks.length > 0) {
          Text($r('app.string.chat_plan_tasks'))
            .fontSize(12)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
          ForEach(this.message.planTasks, (task: PlanConfirmTaskItem, index: number) => {
            this.NumberedListItem(index, task.label)
          }, (task: PlanConfirmTaskItem, index: number) => `${index}-${task.id}-${task.label}`)
        }

        if (this.message.planStatus === 'pending') {
          Row({ space: 8 }) {
            Button($r('app.string.chat_plan_confirm'))
              .type(ButtonType.Capsule)
              .layoutWeight(1)
              .height(36)
              .backgroundColor($r('app.color.accent'))
              .fontColor(Color.White)
              .onClick(() => {
                this.onConfirm(this.message.id);
              })
            Button($r('app.string.chat_plan_cancel'))
              .type(ButtonType.Capsule)
              .layoutWeight(1)
              .height(36)
              .backgroundColor($r('app.color.card_background'))
              .fontColor($r('app.color.primary_text'))
              .onClick(() => {
                this.onCancel(this.message.id);
              })
          }
          .width('100%')
        } else if (this.message.planStatus === 'confirmed') {
          Text($r('app.string.chat_plan_confirmed'))
            .fontSize(12)
            .fontColor($r('app.color.accent'))
            .width('100%')
            .wordBreak(WordBreak.BREAK_WORD)
        } else {
          Text($r('app.string.chat_plan_cancelled'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
            .wordBreak(WordBreak.BREAK_WORD)
        }
      }
      .alignItems(HorizontalAlign.Start)
      .padding({ left: 12, right: 12, top: 10, bottom: 10 })
      .backgroundColor($r('app.color.card_background'))
      .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 6, bottomRight: 16 })
      .border({ width: 1, color: $r('app.color.divider') })
      .constraintSize({ maxWidth: PLAN_BUBBLE_MAX_WIDTH })
      .clip(true)
    }
    .width(PLAN_BUBBLE_MAX_WIDTH)
    .alignSelf(ItemAlign.Start)
    .clip(true)
    .padding({
      left: PLAN_BUBBLE_LEFT_INSET,
      right: PLAN_BUBBLE_RIGHT_INSET,
      top: 4,
      bottom: 4
    })
  }
}
