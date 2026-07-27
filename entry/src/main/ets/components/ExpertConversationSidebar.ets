import { ExpertConversation } from '../model/ExpertTypes';

const SWIPE_ACTION_ICON_SIZE: number = 18;
const SWIPE_ACTION_BUTTON_SIZE: number = 36;

/** 专家对话左侧会话列表 */
@Component
export struct ExpertConversationSidebar {
  @Prop conversations: ExpertConversation[] = [];
  @Prop activeConversationId: string = '';
  @Prop @Watch('handleRefreshKeyChange') refreshKey: number = 0;
  onSelect: (id: string) => void = (_id: string) => {
  };
  onCreate: () => void = () => {
  };
  onDelete: (id: string) => void = (_id: string) => {
  };
  onTogglePin: (id: string) => void = (_id: string) => {
  };

  private handleRefreshKeyChange(): void {
  }

  @Builder
  ConversationSwipeActions(conversation: ExpertConversation) {
    Row({ space: 8 }) {
      Button({ type: ButtonType.Circle }) {
        Image(conversation.pinned ? $r('app.media.pin_fill_1') : $r('app.media.pin'))
          .width(SWIPE_ACTION_ICON_SIZE)
          .height(SWIPE_ACTION_ICON_SIZE)
          .fillColor($r('app.color.primary_text'))
      }
      .width(SWIPE_ACTION_BUTTON_SIZE)
      .height(SWIPE_ACTION_BUTTON_SIZE)
      .backgroundColor($r('app.color.page_background'))
      .onClick(() => {
        this.onTogglePin(conversation.id);
      })

      Button({ type: ButtonType.Circle }) {
        Image($r('app.media.trash'))
          .width(SWIPE_ACTION_ICON_SIZE)
          .height(SWIPE_ACTION_ICON_SIZE)
          .fillColor($r('app.color.danger_text'))
      }
      .width(SWIPE_ACTION_BUTTON_SIZE)
      .height(SWIPE_ACTION_BUTTON_SIZE)
      .backgroundColor('#FFEBEE')
      .onClick(() => {
        this.onDelete(conversation.id);
      })
    }
    .height('100%')
    .padding({ left: 8, right: 12 })
    .justifyContent(FlexAlign.End)
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  ConversationItem(conversation: ExpertConversation) {
    Row({ space: 8 }) {
      Column({ space: 4 }) {
        Row({ space: 4 }) {
          if (conversation.pinned) {
            Text($r('app.string.expert_pinned_badge'))
              .fontSize(10)
              .fontColor($r('app.color.accent'))
          }
          Text(conversation.title.length > 0 ? conversation.title : $r('app.string.expert_new_conversation'))
            .fontSize(14)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
            .layoutWeight(1)
        }
        .width('100%')
        .alignItems(VerticalAlign.Center)

        Text(conversation.messages.length > 0 ?
          `${conversation.messages.length} 条消息` : $r('app.string.expert_conversations_empty_hint'))
          .fontSize(11)
          .fontColor($r('app.color.secondary_text'))
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .width('100%')
          .textAlign(TextAlign.Start)
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)
    }
    .width('100%')
    .padding({ left: 12, right: 12, top: 10, bottom: 10 })
    .backgroundColor(this.activeConversationId === conversation.id ? '#F5F5F5' : Color.Transparent)
    .borderRadius(8)
    .onClick(() => {
      this.onSelect(conversation.id);
    })
  }

  build() {
    Column() {
      Row({ space: 8 }) {
        Text($r('app.string.expert_conversations_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)

        Button($r('app.string.expert_new_conversation'))
          .type(ButtonType.Capsule)
          .fontSize(11)
          .height(28)
          .backgroundColor($r('app.color.accent'))
          .fontColor(Color.White)
          .onClick(() => {
            this.onCreate();
          })
      }
      .width('100%')
      .padding({ left: 12, right: 8, top: 8, bottom: 4 })
      .alignItems(VerticalAlign.Center)

      if (this.conversations.length === 0) {
        Text($r('app.string.expert_conversations_empty'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .padding({ left: 12, right: 12, top: 24 })
      } else {
        List({ space: 4 }) {
          ForEach(this.conversations, (conversation: ExpertConversation) => {
            ListItem() {
              this.ConversationItem(conversation)
            }
            .swipeAction({
              end: {
                builder: () => {
                  this.ConversationSwipeActions(conversation);
                }
              },
              edgeEffect: SwipeEdgeEffect.Spring
            })
          }, (conversation: ExpertConversation) => `${conversation.id}-${this.refreshKey}-${conversation.updatedAt}`)
        }
        .layoutWeight(1)
        .width('100%')
        .padding({ left: 4, right: 4, bottom: 8 })
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.card_background'))
  }
}
