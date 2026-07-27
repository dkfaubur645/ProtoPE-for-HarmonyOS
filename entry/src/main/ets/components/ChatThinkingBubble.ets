import { ChatStreamingText } from './ChatStreamingText';

/** 思考过程气泡，对齐 Electron ChatThinkingBubble */
@Component
export struct ChatThinkingBubble {
  @Prop content: string = '';
  @Prop isStreaming: boolean = false;
  @Prop refreshKey: number = 0;

  @State collapsed: boolean = true;
  private scroller: Scroller = new Scroller();

  aboutToAppear(): void {
    if (this.isStreaming) {
      this.collapsed = false;
    }
  }

  private charCount(): number {
    return this.content.length;
  }

  private toggleCollapsed(): void {
    this.collapsed = !this.collapsed;
  }

  build() {
    Row() {
      Column() {
        Row({ space: 8 }) {
          if (this.isStreaming) {
            LoadingProgress()
              .width(14)
              .height(14)
              .color($r('app.color.chat_thinking_accent'))
          } else {
            Text('·')
              .fontSize(14)
              .fontColor($r('app.color.chat_thinking_accent'))
              .width(14)
              .textAlign(TextAlign.Center)
          }

          Text($r('app.string.chat_thinking_process'))
            .fontSize(12)
            .fontColor($r('app.color.primary_text'))
            .layoutWeight(1)

          Text(this.charCount() > 0 ? `${this.charCount()}字` : '')
            .fontSize(10)
            .fontColor($r('app.color.secondary_text'))
            .visibility(this.charCount() > 0 ? Visibility.Visible : Visibility.None)

          Text($r('app.string.chat_thinking_running'))
            .fontSize(10)
            .fontColor($r('app.color.secondary_text'))
            .visibility(this.isStreaming && this.charCount() === 0 ? Visibility.Visible : Visibility.None)

          Text(this.collapsed ? $r('app.string.chat_thinking_expand') : $r('app.string.chat_thinking_collapse'))
            .fontSize(10)
            .fontColor($r('app.color.secondary_text'))
        }
        .width('100%')
        .padding({ left: 12, right: 12, top: 10, bottom: 10 })
        .onClick(() => {
          this.toggleCollapsed();
        })

        if (!this.collapsed) {
          Scroll(this.scroller) {
            if (this.charCount() > 0) {
              if (this.isStreaming) {
                ChatStreamingText({
                  text: this.content,
                  fontSize: 11,
                  lineHeight: 18,
                  fontColor: $r('app.color.secondary_text')
                })
              } else {
                Text(this.content)
                  .fontSize(11)
                  .fontColor($r('app.color.secondary_text'))
                  .lineHeight(18)
                  .width('100%')
              }
            } else if (this.isStreaming) {
              Text($r('app.string.chat_thinking_running'))
                .fontSize(11)
                .fontColor($r('app.color.secondary_text'))
            }
          }
          .width('100%')
          .height(120)
          .padding({ left: 12, right: 12, bottom: 10 })
          .scrollBar(BarState.Auto)
          .edgeEffect(EdgeEffect.Spring)
        }
      }
      .width('100%')
      .backgroundColor($r('app.color.chat_thinking_bg'))
      .borderRadius(16)
      .border({
        width: 1,
        color: $r('app.color.chat_thinking_border')
      })
      .clip(true)
    }
    .width('100%')
    .justifyContent(FlexAlign.Start)
    .constraintSize({ maxWidth: '92%' })
  }
}
