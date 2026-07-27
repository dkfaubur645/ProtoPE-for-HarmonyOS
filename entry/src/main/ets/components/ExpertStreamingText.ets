const STREAM_FONT_SIZE: number = 15;
const STREAM_LINE_HEIGHT: number = 22;

/**
 * 流式纯文本气泡（对齐工作区 ChatPanel 助手气泡，流式结束后再切 Markdown）
 * 使用 @State 镜像 @Prop，确保 ArkUI 在高频增量更新时可靠重绘
 */
@Component
export struct ExpertStreamingText {
  @Prop @Watch('syncDisplayText') text: string = '';
  @State private displayText: string = '';

  aboutToAppear(): void {
    this.displayText = this.text;
  }

  private syncDisplayText(): void {
    this.displayText = this.text;
  }

  build() {
    Text(this.displayText.length > 0 ? `${this.displayText}▍` : '▍')
      .constraintSize({ maxWidth: '100%' })
      .fontSize(STREAM_FONT_SIZE)
      .fontColor($r('app.color.primary_text'))
      .lineHeight(STREAM_LINE_HEIGHT)
      .wordBreak(WordBreak.BREAK_WORD)
      .copyOption(CopyOptions.LocalDevice)
      .textAlign(TextAlign.Start)
  }
}
