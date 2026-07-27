const DEFAULT_FONT_SIZE: number = 13;
const DEFAULT_LINE_HEIGHT: number = 20;

/**
 * 工作区主对话流式纯文本（对齐 ExpertStreamingText，适配 ChatPanel 字号）
 * 使用 @State 镜像 @Prop，确保 ArkUI 在高频增量更新时可靠重绘
 */
@Component
export struct ChatStreamingText {
  @Prop @Watch('syncDisplayText') text: string = '';
  @Prop fontSize: number = DEFAULT_FONT_SIZE;
  @Prop lineHeight: number = DEFAULT_LINE_HEIGHT;
  @Prop fontColor: ResourceColor = $r('app.color.primary_text');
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
      .fontSize(this.fontSize)
      .fontColor(this.fontColor)
      .lineHeight(this.lineHeight)
      .wordBreak(WordBreak.BREAK_WORD)
      .copyOption(CopyOptions.LocalDevice)
      .textAlign(TextAlign.Start)
  }
}
