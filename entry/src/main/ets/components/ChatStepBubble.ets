const STEP_BUBBLE_WIDTH: string = '92%';

/** 生成步骤气泡，对齐 Electron ChatStepBubble（仅状态，无代码详情） */
@Component
export struct ChatStepBubble {
  @Prop label: string = '';
  @Prop detail: string = '';
  @Prop status: string = 'running';
  @Prop detailVisible: boolean = true;
  onToggleDetail: () => void = () => {
  };

  private canToggleDetail(): boolean {
    return this.detail.length > 0 && this.status !== 'running';
  }

  build() {
    Row() {
      Column() {
        Row({ space: 8 }) {
          if (this.status === 'running') {
            LoadingProgress()
              .width(14)
              .height(14)
              .color($r('app.color.accent'))
          } else if (this.status === 'completed') {
            SymbolGlyph($r('sys.symbol.checkmark'))
              .fontSize(12)
              .fontColor([$r('app.color.success_text')])
              .width(14)
              .height(14)
          } else {
            SymbolGlyph($r('sys.symbol.xmark'))
              .fontSize(12)
              .fontColor([$r('app.color.danger_text')])
              .width(14)
              .height(14)
          }

          Text(this.label)
            .fontSize(12)
            .fontColor($r('app.color.primary_text'))
            .textAlign(TextAlign.Start)
            .wordBreak(WordBreak.BREAK_WORD)
            .layoutWeight(1)
            .flexShrink(1)

          if (this.canToggleDetail()) {
            SymbolGlyph(this.detailVisible ?
              $r('sys.symbol.chevron_up') : $r('sys.symbol.chevron_down'))
              .fontSize(12)
              .fontColor([$r('app.color.secondary_text')])
              .width(14)
              .height(14)
          } else if (this.status === 'running') {
            Text($r('app.string.chat_step_running'))
              .fontSize(10)
              .fontColor($r('app.color.secondary_text'))
          } else {
            Text(this.status === 'completed' ? $r('app.string.chat_step_done') :
              $r('app.string.chat_step_failed'))
              .fontSize(10)
              .fontColor(this.status === 'completed' ? $r('app.color.success_text') :
                $r('app.color.danger_text'))
          }
        }
        .width('100%')
        .alignItems(VerticalAlign.Center)
        .onClick(() => {
          if (this.canToggleDetail()) {
            this.onToggleDetail();
          }
        })

        if (this.detailVisible && this.detail.length > 0) {
          Text(this.detail)
            .fontSize(11)
            .fontColor($r('app.color.secondary_text'))
            .lineHeight(18)
            .textAlign(TextAlign.Start)
            .wordBreak(WordBreak.BREAK_ALL)
            .width('100%')
            .margin({ top: 6 })
        }
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
      .padding({ left: 12, right: 12, top: 10, bottom: 10 })
      .backgroundColor($r('app.color.chat_thinking_bg'))
      .borderRadius({ topLeft: 16, topRight: 16, bottomLeft: 6, bottomRight: 16 })
      .border({ width: 1, color: $r('app.color.chat_thinking_border') })
      .clip(true)
    }
    .width(STEP_BUBBLE_WIDTH)
    .alignSelf(ItemAlign.Start)
    .justifyContent(FlexAlign.Start)
    .padding({ left: 12, right: 48, top: 4, bottom: 4 })
    .clip(true)
  }
}
