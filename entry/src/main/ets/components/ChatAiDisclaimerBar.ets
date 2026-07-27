import { IconButton } from './IconButton';

/** AI 生成内容提示条（可关闭） */
@Component
export struct ChatAiDisclaimerBar {
  onDismiss: () => void = () => {
  };

  build() {
    Row({ space: 8 }) {
      Text($r('app.string.ai_generated_disclaimer'))
        .fontSize(11)
        .fontColor($r('app.color.secondary_text'))
        .layoutWeight(1)
        .textAlign(TextAlign.Start)
      IconButton({
        icon: $r('sys.symbol.xmark'),
        useSymbol: true,
        buttonSize: 24,
        iconSize: 12,
        accessibilityLabel: $r('app.string.chat_ai_disclaimer_close'),
        action: () => {
          this.onDismiss();
        }
      })
    }
    .width('100%')
    .padding({ left: 12, right: 4, top: 6, bottom: 6 })
    .backgroundColor('#FFF9E6')
    .border({ width: { bottom: 1 }, color: $r('app.color.divider') })
  }
}
