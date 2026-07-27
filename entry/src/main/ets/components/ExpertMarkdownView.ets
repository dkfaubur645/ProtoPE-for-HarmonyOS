import {
  MarkdownBlock,
  MarkdownInlineSegment,
  parseInlineSegments,
  parseMarkdownBlocks
} from '../common/shared/markdown/markdownRender';

const BODY_FONT_SIZE: number = 15;
const BODY_LINE_HEIGHT: number = 22;

/** 专家对话 Markdown 渲染（流式结束后展示，流式阶段使用 ExpertStreamingText） */
@Component
export struct ExpertMarkdownView {
  @Prop @Watch('handleContentChange') content: string = '';
  @State private blocks: MarkdownBlock[] = [];

  aboutToAppear(): void {
    this.blocks = parseMarkdownBlocks(this.content);
  }

  private handleContentChange(): void {
    this.blocks = parseMarkdownBlocks(this.content);
  }

  @Builder
  InlineText(text: string, baseColor: ResourceColor) {
    Text() {
      ForEach(parseInlineSegments(text), (segment: MarkdownInlineSegment, index: number) => {
        if (segment.kind === 'bold') {
          Span(segment.text)
            .fontWeight(FontWeight.Bold)
            .fontColor(baseColor)
        } else if (segment.kind === 'italic') {
          Span(segment.text)
            .fontStyle(FontStyle.Italic)
            .fontColor(baseColor)
        } else if (segment.kind === 'code') {
          Span(segment.text)
            .fontColor($r('app.color.primary_text'))
            .backgroundColor('#F0F0F0')
        } else if (segment.kind === 'link') {
          Span(segment.text)
            .fontColor($r('app.color.accent'))
            .decoration({ type: TextDecorationType.Underline })
        } else {
          Span(segment.text)
            .fontColor(baseColor)
        }
      }, (segment: MarkdownInlineSegment, index: number) =>
      `${index}-${segment.kind}-${segment.text.length}`)
    }
    .constraintSize({ maxWidth: '100%' })
    .fontSize(BODY_FONT_SIZE)
    .lineHeight(BODY_LINE_HEIGHT)
    .wordBreak(WordBreak.BREAK_WORD)
    .copyOption(CopyOptions.LocalDevice)
    .textAlign(TextAlign.Start)
  }

  @Builder
  BlockView(block: MarkdownBlock) {
    if (block.kind === 'heading') {
      Text(block.text.length > 0 ? block.text : ' ')
        .constraintSize({ maxWidth: '100%' })
        .fontSize(block.level <= 1 ? 20 : block.level === 2 ? 18 : 17)
        .fontWeight(FontWeight.Bold)
        .fontColor($r('app.color.primary_text'))
        .lineHeight(BODY_LINE_HEIGHT + 4)
        .wordBreak(WordBreak.BREAK_WORD)
        .copyOption(CopyOptions.LocalDevice)
        .textAlign(TextAlign.Start)
        .margin({ top: 4, bottom: 2 })
    } else if (block.kind === 'code') {
      Text(block.text.length > 0 ? block.text : ' ')
        .constraintSize({ maxWidth: '100%' })
        .fontSize(12)
        .fontColor($r('app.color.primary_text'))
        .fontFamily('monospace')
        .lineHeight(18)
        .wordBreak(WordBreak.BREAK_WORD)
        .textAlign(TextAlign.Start)
        .backgroundColor('#F3F3F3')
        .padding(10)
        .borderRadius(8)
        .copyOption(CopyOptions.LocalDevice)
        .margin({ top: 4, bottom: 4 })
    } else if (block.kind === 'ul') {
      Column({ space: 4 }) {
        ForEach(block.items, (item: string, index: number) => {
          Row({ space: 6 }) {
            Text('•')
              .fontSize(BODY_FONT_SIZE)
              .fontColor($r('app.color.primary_text'))
              .textAlign(TextAlign.Start)
            Column() {
              this.InlineText(item, $r('app.color.primary_text'))
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
          }
          .width('100%')
          .alignItems(VerticalAlign.Top)
          .justifyContent(FlexAlign.Start)
        }, (item: string, index: number) => `ul-${index}-${item.length}`)
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .margin({ top: 2, bottom: 2 })
    } else if (block.kind === 'ol') {
      Column({ space: 4 }) {
        ForEach(block.items, (item: string, index: number) => {
          Row({ space: 6 }) {
            Text(`${index + 1}.`)
              .fontSize(BODY_FONT_SIZE)
              .fontColor($r('app.color.primary_text'))
              .textAlign(TextAlign.Start)
            Column() {
              this.InlineText(item, $r('app.color.primary_text'))
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
          }
          .width('100%')
          .alignItems(VerticalAlign.Top)
          .justifyContent(FlexAlign.Start)
        }, (item: string, index: number) => `ol-${index}-${item.length}`)
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .margin({ top: 2, bottom: 2 })
    } else if (block.kind === 'quote') {
      Column() {
        this.InlineText(block.text, $r('app.color.secondary_text'))
      }
      .width('100%')
      .padding({ left: 10 })
      .border({ width: { left: 3 }, color: $r('app.color.divider') })
      .margin({ top: 2, bottom: 2 })
    } else if (block.kind === 'hr') {
      Divider()
        .color($r('app.color.divider'))
        .margin({ top: 6, bottom: 6 })
    } else if (block.kind === 'table') {
      Column() {
        ForEach(block.rows, (row: string[], rowIndex: number) => {
          Row() {
            ForEach(row, (cell: string, cellIndex: number) => {
              Column() {
                if (rowIndex === 0) {
                  Text(cell.length > 0 ? cell : ' ')
                    .fontSize(BODY_FONT_SIZE)
                    .fontWeight(FontWeight.Bold)
                    .fontColor($r('app.color.primary_text'))
                    .lineHeight(BODY_LINE_HEIGHT)
                    .wordBreak(WordBreak.BREAK_WORD)
                    .copyOption(CopyOptions.LocalDevice)
                    .width('100%')
                } else {
                  this.InlineText(cell, $r('app.color.primary_text'))
                }
              }
              .layoutWeight(1)
              .padding({ left: 8, right: 8, top: 6, bottom: 6 })
              .backgroundColor(rowIndex === 0 ? '#F5F5F5' : Color.Transparent)
              .border({ width: { right: 1, bottom: 1 }, color: $r('app.color.divider') })
              .alignItems(HorizontalAlign.Start)
            }, (cell: string, cellIndex: number) => `cell-${rowIndex}-${cellIndex}-${cell.length}`)
          }
          .width('100%')
          .alignItems(VerticalAlign.Top)
        }, (row: string[], rowIndex: number) => `row-${rowIndex}-${row.length}`)
      }
      .width('100%')
      .border({ width: 1, color: $r('app.color.divider') })
      .borderRadius(6)
      .clip(true)
      .margin({ top: 4, bottom: 4 })
    } else {
      this.InlineText(block.text, $r('app.color.primary_text'))
    }
  }

  build() {
    Column({ space: 2 }) {
      if (this.blocks.length === 0) {
        Text(this.content.length > 0 ? this.content : ' ')
          .constraintSize({ maxWidth: '100%' })
          .fontSize(BODY_FONT_SIZE)
          .fontColor($r('app.color.primary_text'))
          .lineHeight(BODY_LINE_HEIGHT)
          .wordBreak(WordBreak.BREAK_WORD)
          .copyOption(CopyOptions.LocalDevice)
          .textAlign(TextAlign.Start)
      } else {
        ForEach(this.blocks, (block: MarkdownBlock, index: number) => {
          this.BlockView(block)
        }, (block: MarkdownBlock, index: number) =>
        `${index}-${block.kind}-${block.text.length}-${block.items.length}-${block.rows.length}`)
      }
    }
    .alignItems(HorizontalAlign.Start)
    .alignSelf(ItemAlign.Start)
    .width('100%')
  }
}
