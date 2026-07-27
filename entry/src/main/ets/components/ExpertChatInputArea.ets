import { ExpertProfile } from '../model/ExpertTypes';
import { IconButton } from './IconButton';

/** 专家对话输入区（与消息列表分离，避免流式刷新时闪烁） */
@Component
export struct ExpertChatInputArea {
  @Prop experts: ExpertProfile[] = [];
  @Prop isStreaming: boolean = false;
  @Prop webSearchEnabled: boolean = false;
  @Prop @Watch('syncInputDraftFromParent') inputDraftProp: string = '';
  onInputChange: (value: string) => void = (_value: string) => {
  };
  onWebSearchToggle: (enabled: boolean) => void = (_enabled: boolean) => {
  };
  onSend: (text: string) => Promise<void> = (_text: string): Promise<void> => Promise.resolve();
  onAbort: () => void = () => {
  };
  onError: (message: string) => void = (_message: string) => {
  };

  @State inputDraft: string = '';
  @State isSending: boolean = false;
  @State showMentionPicker: boolean = false;
  @State mentionQuery: string = '';

  aboutToAppear(): void {
    this.inputDraft = this.inputDraftProp;
  }

  private syncInputDraftFromParent(): void {
    if (this.inputDraft !== this.inputDraftProp) {
      this.inputDraft = this.inputDraftProp;
    }
  }

  private getFilteredExperts(): ExpertProfile[] {
    const query = this.mentionQuery.toLowerCase();
    const filtered: ExpertProfile[] = [];
    for (let i = 0; i < this.experts.length; i++) {
      const expert = this.experts[i];
      if (query.length === 0 || expert.name.toLowerCase().includes(query)) {
        filtered.push(expert);
      }
    }
    return filtered;
  }

  private updateMentionPicker(text: string): void {
    const atIndex = text.lastIndexOf('@');
    if (atIndex < 0) {
      this.showMentionPicker = false;
      this.mentionQuery = '';
      return;
    }
    const tail = text.substring(atIndex + 1);
    if (tail.includes('\n') || tail.includes(' ')) {
      this.showMentionPicker = false;
      this.mentionQuery = '';
      return;
    }
    this.mentionQuery = tail;
    this.showMentionPicker = this.experts.length > 0;
  }

  private selectMentionExpert(expert: ExpertProfile): void {
    const atIndex = this.inputDraft.lastIndexOf('@');
    const prefix = atIndex >= 0 ? this.inputDraft.substring(0, atIndex) : '';
    this.inputDraft = `${prefix}@${expert.name} `;
    this.onInputChange(this.inputDraft);
    this.showMentionPicker = false;
    this.mentionQuery = '';
  }

  private handleSend(): void {
    const sendingText = this.inputDraft.trim();
    if (sendingText.length === 0) {
      this.onError('请输入消息');
      return;
    }
    if (this.isSending || this.isStreaming) {
      return;
    }
    this.inputDraft = '';
    this.onInputChange('');
    this.showMentionPicker = false;
    this.isSending = true;
    this.onSend(sendingText).then(() => {
      this.isSending = false;
    }).catch((error: Object) => {
      this.isSending = false;
      this.inputDraft = sendingText;
      this.onInputChange(sendingText);
      let message = '发送失败';
      if (error instanceof Error && error.message.length > 0) {
        message = error.message;
      }
      this.onError(message);
    });
  }

  @Builder
  MentionBubble() {
    Column({ space: 0 }) {
      Text($r('app.string.expert_mention_title'))
        .fontSize(11)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .padding({ left: 12, right: 12, top: 10, bottom: 6 })

      if (this.getFilteredExperts().length === 0) {
        Text($r('app.string.expert_mention_empty'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .padding({ left: 12, right: 12, bottom: 10 })
      } else {
        ForEach(this.getFilteredExperts(), (expert: ExpertProfile) => {
          Row({ space: 8 }) {
            Text(expert.name)
              .fontSize(13)
              .fontWeight(FontWeight.Medium)
              .fontColor($r('app.color.primary_text'))
              .layoutWeight(1)
          }
          .width('100%')
          .padding({ left: 12, right: 12, top: 10, bottom: 10 })
          .onClick(() => {
            this.selectMentionExpert(expert);
          })
        }, (expert: ExpertProfile) => expert.id)
      }
    }
    .width('100%')
    .constraintSize({ maxHeight: 200 })
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
    .shadow({
      radius: 16,
      color: '#12000000',
      offsetX: 0,
      offsetY: 4
    })
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      Column() {
        Stack({ alignContent: Alignment.BottomEnd }) {
          TextArea({
            text: this.inputDraft,
            placeholder: $r('app.string.expert_input_placeholder')
          })
            .width('100%')
            .height(72)
            .fontSize(14)
            .backgroundColor($r('app.color.card_background'))
            .padding({ right: 112, bottom: 4 })
            .enterKeyType(EnterKeyType.Send)
            .enabled(!this.isStreaming && !this.isSending)
            .onChange((value: string) => {
              this.inputDraft = value;
              this.onInputChange(value);
              this.updateMentionPicker(value);
            })
            .onSubmit(() => {
              this.handleSend();
            })

          Row({ space: 4 }) {
            IconButton({
              icon: $r('app.media.worldclock'),
              isActive: this.webSearchEnabled,
              isMuted: !this.webSearchEnabled,
              accessibilityLabel: $r('app.string.expert_web_search_toggle'),
              action: () => {
                this.onWebSearchToggle(!this.webSearchEnabled);
              }
            })

            if (this.isStreaming) {
              Button($r('app.string.chat_abort'))
                .type(ButtonType.Capsule)
                .height(28)
                .fontSize(12)
                .padding({ left: 14, right: 14 })
                .backgroundColor('#D32F2F')
                .fontColor(Color.White)
                .onClick(() => {
                  this.onAbort();
                })
            } else {
              Button($r('app.string.chat_send'))
                .type(ButtonType.Capsule)
                .height(28)
                .fontSize(12)
                .padding({ left: 14, right: 14 })
                .backgroundColor(this.inputDraft.trim().length > 0 ? $r('app.color.accent') : $r('app.color.divider'))
                .fontColor(this.inputDraft.trim().length > 0 ? Color.White : $r('app.color.secondary_text'))
                .enabled(!this.isSending && !this.isStreaming && this.inputDraft.trim().length > 0)
                .onClick(() => {
                  this.handleSend();
                })
            }
          }
          .margin({ right: 8, bottom: 8 })
        }
        .width('100%')
        .padding({ left: 12, right: 12, top: 8, bottom: 4 })

        Text($r('app.string.ai_generated_disclaimer'))
          .fontSize(10)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .textAlign(TextAlign.Center)
          .padding({ top: 2, bottom: 10 })
      }
      .width('100%')
      .backgroundColor($r('app.color.page_background'))

      if (this.showMentionPicker) {
        Column() {
          this.MentionBubble()
        }
        .width('100%')
        .padding({ left: 12, right: 12, bottom: 132 })
      }
    }
    .width('100%')
  }
}
