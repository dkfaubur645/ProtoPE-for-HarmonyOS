import { ChatViewModel } from '../viewmodel/ChatViewModel';

/** 主对话输入区（与消息列表分离，流式时不联动重绘） */
@Component
export struct ChatInputArea {
  @Prop isStreaming: boolean = false;
  @Prop readOnly: boolean = false;
  @Prop readOnlyText: string = '';
  onError: (message: string) => void = (_message: string) => {
  };

  @State inputDraft: string = '';
  @State isSending: boolean = false;

  private chatVm: ChatViewModel = ChatViewModel.getInstance();

  aboutToAppear(): void {
    this.inputDraft = this.chatVm.getInputDraft();
  }

  private handleSend(): void {
    if (this.readOnly) {
      this.onError('预览模式下不可使用 AI 对话');
      return;
    }
    const text = this.inputDraft.trim();
    if (text.length === 0) {
      this.onError('请输入消息');
      return;
    }
    if (this.isSending || this.isStreaming) {
      return;
    }
    const sendingText = text;
    this.inputDraft = '';
    this.chatVm.setInputDraft('');
    this.isSending = true;
    this.chatVm.sendMessage(sendingText).then(() => {
      this.isSending = false;
    }).catch((error: Object) => {
      this.isSending = false;
      this.inputDraft = sendingText;
      this.chatVm.setInputDraft(sendingText);
      let message = '发送失败';
      if (error instanceof Error && error.message.length > 0) {
        message = error.message;
      }
      this.onError(message);
    });
  }

  build() {
    if (this.readOnly) {
      Text(this.readOnlyText.length > 0 ? this.readOnlyText : $r('app.string.chat_preview_readonly_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .padding({ left: 6, right: 6, top: 4, bottom: 2 })
        .backgroundColor($r('app.color.card_background'))
    } else {
      Stack({ alignContent: Alignment.BottomEnd }) {
        TextArea({ text: this.inputDraft, placeholder: $r('app.string.chat_input_placeholder') })
          .width('100%')
          .height(72)
          .fontSize(13)
          .placeholderFont({ size: 13 })
          .backgroundColor($r('app.color.card_background'))
          .padding({ right: 68, bottom: 2 })
          .enterKeyType(EnterKeyType.Send)
          .enabled(!this.isStreaming && !this.isSending && !this.readOnly)
          .onChange((value: string) => {
            this.inputDraft = value;
            this.chatVm.setInputDraft(value);
          })
          .onSubmit(() => {
            this.handleSend();
          })

        if (this.isStreaming) {
          Button($r('app.string.chat_abort'))
            .type(ButtonType.Capsule)
            .height(28)
            .fontSize(12)
            .padding({ left: 14, right: 14 })
            .margin({ right: 4, bottom: 4 })
            .backgroundColor('#D32F2F')
            .fontColor(Color.White)
            .onClick(() => {
              this.chatVm.abortStream();
            })
        } else if (this.isSending) {
          Button($r('app.string.chat_sending'))
            .type(ButtonType.Capsule)
            .height(28)
            .fontSize(12)
            .padding({ left: 14, right: 14 })
            .margin({ right: 4, bottom: 4 })
            .backgroundColor($r('app.color.divider'))
            .fontColor($r('app.color.secondary_text'))
            .enabled(false)
        } else {
          Button($r('app.string.chat_send'))
            .type(ButtonType.Capsule)
            .height(28)
            .fontSize(12)
            .padding({ left: 14, right: 14 })
            .margin({ right: 4, bottom: 4 })
            .backgroundColor(this.inputDraft.trim().length > 0 ? $r('app.color.accent') : $r('app.color.divider'))
            .fontColor(this.inputDraft.trim().length > 0 ? Color.White : $r('app.color.secondary_text'))
            .onClick(() => {
              this.handleSend();
            })
        }
      }
      .width('100%')
      .padding({ left: 6, right: 6, top: 4, bottom: 6 })
      .backgroundColor($r('app.color.card_background'))
      .border({ width: { top: 1 }, color: $r('app.color.divider') })
      .zIndex(10)
    }
  }
}
