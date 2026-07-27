import { ChatMessage, WritePermissionChoice } from '../model/ChatTypes';
import { ChatViewModel } from '../viewmodel/ChatViewModel';
import { ChatMessageList } from './ChatMessageList';
import { ChatInputArea } from './ChatInputArea';
import { ChatClarifyConfirmBubble } from './ChatClarifyConfirmBubble';
import { ChatAiDisclaimerBar } from './ChatAiDisclaimerBar';
import { PreferencesService } from '../service/PreferencesService';

@Component
export struct ChatPanel {
  @Prop messages: ChatMessage[] = [];
  @Prop isStreaming: boolean = false;
  @Prop refreshKey: number = 0;
  @Prop streamTailLength: number = 0;
  @Prop stepRevision: number = 0;
  @Prop showWritePermissionDialog: boolean = false;
  @Prop pendingWriteFileCount: number = 0;
  @Prop readOnly: boolean = false;
  onError: (message: string) => void = (_message: string) => {
  };

  private chatVm: ChatViewModel = ChatViewModel.getInstance();
  @State private showAiDisclaimer: boolean = true;

  aboutToAppear(): void {
    PreferencesService.loadUserPreferences().then((prefs) => {
      this.showAiDisclaimer = !prefs.chatAiDisclaimerDismissed;
    }).catch(() => {
      this.showAiDisclaimer = true;
    });
  }

  private dismissAiDisclaimer(): void {
    this.showAiDisclaimer = false;
    PreferencesService.loadUserPreferences().then((prefs) => {
      prefs.chatAiDisclaimerDismissed = true;
      return PreferencesService.saveUserPreferences(prefs);
    }).catch(() => {
    });
  }

  private handleWriteChoice(choice: WritePermissionChoice): void {
    this.chatVm.handleWritePermissionChoice(choice).catch((error: Error) => {
      this.onError(error.message);
    });
  }

  private pendingClarifyMessage(): ChatMessage | null {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      if (this.messages[i].kind === 'clarify-confirm' && this.messages[i].clarifyStatus === 'pending') {
        return this.messages[i];
      }
    }
    return null;
  }

  private pendingClarifyIndex(): number {
    const msg = this.pendingClarifyMessage();
    if (msg === null) {
      return 0;
    }
    return msg.clarifyCurrentIndex;
  }

  @Builder
  WritePermissionBar() {
    if (this.showWritePermissionDialog) {
      Column({ space: 10 }) {
        Text($r('app.string.write_permission_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
        Text($r('app.string.write_permission_message'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
        Text(`${this.pendingWriteFileCount} 个文件`)
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
        Row({ space: 8 }) {
          Button($r('app.string.write_permission_once'))
            .type(ButtonType.Capsule)
            .layoutWeight(1)
            .height(36)
            .fontSize(12)
            .backgroundColor($r('app.color.accent'))
            .fontColor(Color.White)
            .onClick(() => {
              this.handleWriteChoice('once');
            })
          Button($r('app.string.write_permission_always'))
            .type(ButtonType.Capsule)
            .layoutWeight(1)
            .height(36)
            .fontSize(12)
            .backgroundColor($r('app.color.card_background'))
            .fontColor($r('app.color.primary_text'))
            .onClick(() => {
              this.handleWriteChoice('always');
            })
          Button($r('app.string.write_permission_deny'))
            .type(ButtonType.Capsule)
            .layoutWeight(1)
            .height(36)
            .fontSize(12)
            .backgroundColor($r('app.color.page_background'))
            .fontColor($r('app.color.secondary_text'))
            .onClick(() => {
              this.handleWriteChoice('deny');
            })
        }
        .width('100%')
      }
      .width('100%')
      .padding(12)
      .backgroundColor($r('app.color.chat_thinking_bg'))
      .border({ width: { top: 1, bottom: 1 }, color: $r('app.color.divider') })
    }
  }

  @Builder
  ClarifyOverlay() {
    if (this.pendingClarifyMessage() !== null) {
      Stack({ alignContent: Alignment.Bottom }) {
        ForEach([this.pendingClarifyMessage() as ChatMessage], (msg: ChatMessage) => {
          ChatClarifyConfirmBubble({
            message: msg,
            currentIndex: this.pendingClarifyIndex(),
            onSelectOption: (messageId: string, questionIndex: number, optionId: string) => {
              this.chatVm.selectClarifyOption(messageId, questionIndex, optionId);
            },
            onSelectOptionAndSwitch: (
              messageId: string,
              questionIndex: number,
              optionId: string,
              nextQuestionIndex: number
            ) => {
              this.chatVm.selectClarifyOptionAndSwitch(messageId, questionIndex, optionId, nextQuestionIndex);
            },
            onCustomAnswer: (messageId: string, questionIndex: number, value: string) => {
              this.chatVm.updateClarifyCustomAnswer(messageId, questionIndex, value);
            },
            onCustomAnswerAndSwitch: (
              messageId: string,
              questionIndex: number,
              value: string,
              nextQuestionIndex: number
            ) => {
              this.chatVm.updateClarifyCustomAnswerAndSwitch(messageId, questionIndex, value, nextQuestionIndex);
            },
            onSwitchQuestion: (messageId: string, questionIndex: number) => {
              this.chatVm.switchClarifyQuestion(messageId, questionIndex);
            },
            onConfirm: (messageId: string) => {
              this.chatVm.confirmClarification(messageId).catch((error: Error) => {
                this.onError(error.message.length > 0 ? error.message : '确认需求失败');
              });
            }
          })
        }, (msg: ChatMessage) => `${msg.id}-${msg.clarifyCurrentIndex}-${this.refreshKey}`)
      }
      .width('100%')
      .height('100%')
      .padding({ bottom: 16 })
      .alignContent(Alignment.Bottom)
      .zIndex(30)
      .hitTestBehavior(HitTestMode.Default)
    }
  }

  build() {
    Stack({ alignContent: Alignment.Bottom }) {
      Column() {
        ChatMessageList({
          messages: this.messages,
          isStreaming: this.isStreaming,
          refreshKey: this.refreshKey,
          streamTailLength: this.streamTailLength,
          stepRevision: this.stepRevision,
          onConfirmPlan: (messageId: string) => {
            this.chatVm.confirmPlan(messageId).catch((error: Error) => {
              this.onError(error.message.length > 0 ? error.message : '确认计划失败');
            });
          },
          onCancelPlan: (messageId: string) => {
            this.chatVm.cancelPlan(messageId);
          }
        })
          .layoutWeight(1)
          .width('100%')

        this.WritePermissionBar()

        if (this.showAiDisclaimer && !this.readOnly) {
          ChatAiDisclaimerBar({
            onDismiss: () => {
              this.dismissAiDisclaimer();
            }
          })
        }

        ChatInputArea({
          isStreaming: this.isStreaming,
          readOnly: this.readOnly || this.pendingClarifyMessage() !== null,
          readOnlyText: this.pendingClarifyMessage() !== null ? '请先在追问卡片中完成选择' : '',
          onError: (message: string) => {
            this.onError(message);
          }
        })
      }
      .width('100%')
      .height('100%')
      .backgroundColor($r('app.color.card_background'))

      this.ClarifyOverlay()
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.card_background'))
  }
}
