@CustomDialog
export struct NameInputDialog {
  controller?: CustomDialogController;
  title: ResourceStr = '';
  placeholder: ResourceStr = '';
  initialValue: string = '';
  confirmLabel: ResourceStr = '';
  onConfirm: (value: string) => void = (_value: string) => {
  };

  @State inputValue: string = '';

  aboutToAppear(): void {
    this.inputValue = this.initialValue;
  }

  build() {
    Column({ space: 16 }) {
      Text(this.title)
        .fontSize(18)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')

      TextInput({ text: $$this.inputValue, placeholder: this.placeholder })
        .width('100%')
        .height(40)
        .backgroundColor($r('app.color.page_background'))
        .borderRadius(8)
        .padding({ left: 12, right: 12 })

      Row({ space: 12 }) {
        Button($r('app.string.dialog_cancel'))
          .type(ButtonType.Capsule)
          .backgroundColor($r('app.color.page_background'))
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)
          .height(36)
          .onClick(() => {
            if (this.controller !== undefined) {
              this.controller.close();
            }
          })

        Button(this.confirmLabel)
          .type(ButtonType.Capsule)
          .backgroundColor($r('app.color.accent'))
          .fontColor(Color.White)
          .layoutWeight(1)
          .height(36)
          .onClick(() => {
            const value: string = this.inputValue.trim().length > 0
              ? this.inputValue.trim()
              : this.initialValue.trim();
            if (value.length === 0) {
              return;
            }
            this.onConfirm(value);
            if (this.controller !== undefined) {
              this.controller.close();
            }
          })
      }
      .width('100%')
    }
    .width(320)
    .padding(20)
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
    .shadow({
      radius: 24,
      color: '#1F000000',
      offsetX: 0,
      offsetY: 8
    })
  }
}
