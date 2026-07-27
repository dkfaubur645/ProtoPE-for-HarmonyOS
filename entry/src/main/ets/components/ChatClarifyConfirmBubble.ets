import { ChatMessage, ClarifyOptionItem, ClarifyQuestionItem } from '../model/ChatTypes';

@Component
export struct ChatClarifyConfirmBubble {
  @Prop message: ChatMessage = new ChatMessage('', 'assistant', '');
  @Prop currentIndex: number = 0;
  @State selectedKeys: string = '';
  @State customKeys: string = '';
  onSelectOption: (messageId: string, questionIndex: number, optionId: string) => void = (
    _messageId: string,
    _questionIndex: number,
    _optionId: string
  ) => {
  };
  onSelectOptionAndSwitch: (
    messageId: string,
    questionIndex: number,
    optionId: string,
    nextQuestionIndex: number
  ) => void = (
    _messageId: string,
    _questionIndex: number,
    _optionId: string,
    _nextQuestionIndex: number
  ) => {
  };
  onCustomAnswer: (messageId: string, questionIndex: number, value: string) => void = (
    _messageId: string,
    _questionIndex: number,
    _value: string
  ) => {
  };
  onCustomAnswerAndSwitch: (
    messageId: string,
    questionIndex: number,
    value: string,
    nextQuestionIndex: number
  ) => void = (
    _messageId: string,
    _questionIndex: number,
    _value: string,
    _nextQuestionIndex: number
  ) => {
  };
  onSwitchQuestion: (messageId: string, questionIndex: number) => void = (_messageId: string, _questionIndex: number) => {
  };
  onConfirm: (messageId: string) => void = (_messageId: string) => {
  };

  aboutToAppear(): void {
    this.syncLocalStateFromMessage();
  }

  private syncLocalStateFromMessage(): void {
    const selectedParts: string[] = [];
    const customParts: string[] = [];
    for (let i = 0; i < this.message.clarifyQuestions.length; i++) {
      const q = this.message.clarifyQuestions[i];
      if (q.selectedOptionId.length > 0) {
        selectedParts.push(`${i}:${q.selectedOptionId}`);
      }
      if (q.customAnswer.length > 0) {
        customParts.push(`${i}:${q.customAnswer}`);
      }
    }
    this.selectedKeys = selectedParts.join('|');
    this.customKeys = customParts.join('|');
  }

  private normalizeIndex(): number {
    if (this.message.clarifyQuestions.length === 0) {
      return 0;
    }
    if (this.currentIndex < 0) {
      return 0;
    }
    if (this.currentIndex >= this.message.clarifyQuestions.length) {
      return this.message.clarifyQuestions.length - 1;
    }
    return this.currentIndex;
  }

  private resolveSelectedId(question: ClarifyQuestionItem): string {
    const questionIndex = this.findQuestionIndex(question.id);
    const local = this.getLocalSelected(questionIndex);
    if (local.length > 0) {
      return local;
    }
    return question.selectedOptionId;
  }

  private findQuestionIndex(questionId: string): number {
    for (let i = 0; i < this.message.clarifyQuestions.length; i++) {
      if (this.message.clarifyQuestions[i].id === questionId) {
        return i;
      }
    }
    return -1;
  }

  private getLocalSelected(questionIndex: number): string {
    if (questionIndex < 0) {
      return '';
    }
    const parts = this.selectedKeys.split('|');
    const prefix = `${questionIndex}:`;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(prefix) === 0) {
        return parts[i].substring(prefix.length);
      }
    }
    return '';
  }

  private setLocalSelected(questionIndex: number, optionId: string): void {
    const parts = this.selectedKeys.length > 0 ? this.selectedKeys.split('|') : [];
    const prefix = `${questionIndex}:`;
    let found = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(prefix) === 0) {
        parts[i] = `${questionIndex}:${optionId}`;
        found = true;
      }
    }
    if (!found) {
      parts.push(`${questionIndex}:${optionId}`);
    }
    this.selectedKeys = parts.join('|');
  }

  private getLocalCustom(questionIndex: number): string {
    if (questionIndex < 0) {
      return '';
    }
    const parts = this.customKeys.split('|');
    const prefix = `${questionIndex}:`;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(prefix) === 0) {
        return parts[i].substring(prefix.length);
      }
    }
    if (questionIndex < this.message.clarifyQuestions.length) {
      return this.message.clarifyQuestions[questionIndex].customAnswer;
    }
    return '';
  }

  private setLocalCustom(questionIndex: number, value: string): void {
    const safeValue = value.replace(/\|/g, ' ');
    const parts = this.customKeys.length > 0 ? this.customKeys.split('|') : [];
    const prefix = `${questionIndex}:`;
    let found = false;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].indexOf(prefix) === 0) {
        parts[i] = `${questionIndex}:${safeValue}`;
        found = true;
      }
    }
    if (!found) {
      parts.push(`${questionIndex}:${safeValue}`);
    }
    this.customKeys = parts.join('|');
  }

  private isCustomSelected(question: ClarifyQuestionItem): boolean {
    const selectedId = this.resolveSelectedId(question);
    for (let i = 0; i < question.options.length; i++) {
      if (question.options[i].id === selectedId) {
        return question.options[i].custom;
      }
    }
    return false;
  }

  private isLastQuestion(questionIndex: number): boolean {
    return questionIndex >= this.message.clarifyQuestions.length - 1;
  }

  private submitCustomAnswer(questionIndex: number): void {
    if (questionIndex < 0 || questionIndex >= this.message.clarifyQuestions.length) {
      return;
    }
    const answer = this.getLocalCustom(questionIndex).trim();
    if (answer.length === 0) {
      return;
    }
    if (this.isLastQuestion(questionIndex)) {
      this.onCustomAnswer(this.message.id, questionIndex, answer);
      this.onConfirm(this.message.id);
      return;
    }
    const nextIndex = questionIndex + 1;
    this.onCustomAnswerAndSwitch(this.message.id, questionIndex, answer, nextIndex);
  }

  @Builder
  ProgressDots(currentIndex: number) {
    Row({ space: 6 }) {
      ForEach(this.message.clarifyQuestions, (_question: ClarifyQuestionItem, index: number) => {
        Text(`${index + 1}`)
          .fontSize(11)
          .fontColor(index === currentIndex ? Color.White : $r('app.color.secondary_text'))
          .textAlign(TextAlign.Center)
          .width(22)
          .height(22)
          .backgroundColor(index === currentIndex ? $r('app.color.accent') : $r('app.color.page_background'))
          .borderRadius(11)
          .flexShrink(0)
          .onClick(() => {
            this.onSwitchQuestion(this.message.id, index);
          })
      }, (_question: ClarifyQuestionItem, index: number) => `${index}`)
    }
    .width('100%')
    .constraintSize({ maxWidth: '100%' })
  }

  @Builder
  OptionRow(question: ClarifyQuestionItem, questionIndex: number, option: ClarifyOptionItem) {
    Row({ space: 8 }) {
      Text(this.resolveSelectedId(question) === option.id ? '●' : '○')
        .fontSize(13)
        .fontColor(this.resolveSelectedId(question) === option.id ? $r('app.color.accent') : $r('app.color.secondary_text'))
        .flexShrink(0)
      Column({ space: 4 }) {
        Row({ space: 6 }) {
          Text(option.label)
            .fontSize(12)
            .fontColor($r('app.color.primary_text'))
            .layoutWeight(1)
            .width('100%')
            .constraintSize({ maxWidth: '100%' })
            .wordBreak(WordBreak.BREAK_ALL)
          if (option.recommended) {
            Text('推荐')
              .fontSize(10)
              .fontColor(Color.White)
              .padding({ left: 6, right: 6, top: 2, bottom: 2 })
              .backgroundColor($r('app.color.accent'))
              .borderRadius(8)
              .flexShrink(0)
          }
        }
        .width('100%')
        .constraintSize({ maxWidth: '100%' })
      }
      .layoutWeight(1)
      .constraintSize({ maxWidth: '100%' })
    }
    .width('100%')
    .constraintSize({ maxWidth: '100%' })
    .padding({ left: 10, right: 10, top: 9, bottom: 9 })
    .backgroundColor(this.resolveSelectedId(question) === option.id ? '#0D000000' : $r('app.color.card_background'))
    .border({
      width: 1,
      color: this.resolveSelectedId(question) === option.id ? $r('app.color.accent') : $r('app.color.divider')
    })
    .borderRadius(12)
    .clip(true)
    .onClick(() => {
      this.setLocalSelected(questionIndex, option.id);
      if (option.custom) {
        this.onSelectOption(this.message.id, questionIndex, option.id);
        return;
      }
      if (this.isLastQuestion(questionIndex)) {
        this.onSelectOption(this.message.id, questionIndex, option.id);
        this.onConfirm(this.message.id);
        return;
      }
      const nextIndex = questionIndex + 1;
      this.onSelectOptionAndSwitch(this.message.id, questionIndex, option.id, nextIndex);
    })
  }

  @Builder
  CurrentQuestionCard(question: ClarifyQuestionItem, questionIndex: number) {
    Column({ space: 10 }) {
      Text(`${questionIndex + 1}/${this.message.clarifyQuestions.length} ${question.title}`)
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .constraintSize({ maxWidth: '100%' })
        .wordBreak(WordBreak.BREAK_ALL)
      ForEach(question.options, (option: ClarifyOptionItem) => {
        this.OptionRow(question, questionIndex, option)
      }, (option: ClarifyOptionItem) => option.id)
      if (this.isCustomSelected(question)) {
        Stack({ alignContent: Alignment.End }) {
          TextInput({ text: this.getLocalCustom(questionIndex), placeholder: '输入自定义方案' })
            .width('100%')
            .height(40)
            .fontSize(12)
            .padding({ right: 42 })
            .backgroundColor($r('app.color.page_background'))
            .borderRadius(10)
            .onChange((value: string) => {
              this.setLocalCustom(questionIndex, value);
              this.onCustomAnswer(this.message.id, questionIndex, value);
            })
            .onSubmit(() => {
              this.submitCustomAnswer(questionIndex);
            })
          Row() {
            SymbolGlyph($r('sys.symbol.arrow_right_to_line'))
              .fontSize(15)
              .fontColor([Color.White])
          }
          .width(28)
          .height(28)
          .margin({ right: 6 })
          .justifyContent(FlexAlign.Center)
          .alignItems(VerticalAlign.Center)
          .backgroundColor(this.getLocalCustom(questionIndex).trim().length > 0 ? $r('app.color.accent') : $r('app.color.divider'))
          .opacity(this.getLocalCustom(questionIndex).trim().length > 0 ? 1 : 0.55)
          .borderRadius(14)
          .onClick(() => {
            this.submitCustomAnswer(questionIndex);
          })
        }
        .width('100%')
      }
    }
    .width('100%')
    .constraintSize({ maxWidth: '100%' })
  }

  build() {
    Column({ space: 12 }) {
      Text('请补充需求细节')
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .constraintSize({ maxWidth: '100%' })
        .wordBreak(WordBreak.BREAK_ALL)
      Text('点击选项后自动进入下一问；最后一问选择后将直接发送给模型。')
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .lineHeight(18)
        .width('100%')
        .constraintSize({ maxWidth: '100%' })
        .wordBreak(WordBreak.BREAK_ALL)
      if (this.message.clarifyQuestions.length > 0) {
        this.ProgressDots(this.normalizeIndex())
        this.CurrentQuestionCard(this.message.clarifyQuestions[this.normalizeIndex()], this.normalizeIndex())
      }
      if (this.message.clarifyStatus === 'confirmed') {
        Text('已确认需求，正在完整生成…')
          .fontSize(12)
          .fontColor($r('app.color.accent'))
          .width('100%')
          .wordBreak(WordBreak.BREAK_ALL)
      }
    }
    .width('100%')
    .constraintSize({ maxWidth: '100%' })
    .alignItems(HorizontalAlign.Start)
    .padding({ left: 14, right: 14, top: 12, bottom: 12 })
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(16)
    .border({ width: 1, color: $r('app.color.divider') })
    .shadow({ radius: 16, color: '#22000000', offsetX: 0, offsetY: 6 })
    .hitTestBehavior(HitTestMode.Default)
  }
}
