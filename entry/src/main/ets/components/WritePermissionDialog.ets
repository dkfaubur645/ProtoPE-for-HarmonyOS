import { WritePermissionChoice } from '../model/ChatTypes';

@CustomDialog
export struct WritePermissionDialog {
  controller?: CustomDialogController;
  fileCount: number = 0;
  onChoice: (choice: WritePermissionChoice) => void = (_choice: WritePermissionChoice) => {
  };

  build() {
    Column({ space: 16 }) {
      Text($r('app.string.write_permission_title'))
        .fontSize(18)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')

      Text($r('app.string.write_permission_message'))
        .fontSize(14)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
      Text(`${this.fileCount} 个文件`)
        .fontSize(13)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')

      Button($r('app.string.write_permission_once'))
        .type(ButtonType.Capsule)
        .width('100%')
        .height(40)
        .backgroundColor($r('app.color.accent'))
        .fontColor(Color.White)
        .onClick(() => {
          this.onChoice('once');
          if (this.controller !== undefined) {
            this.controller.close();
          }
        })

      Button($r('app.string.write_permission_always'))
        .type(ButtonType.Capsule)
        .width('100%')
        .height(40)
        .backgroundColor($r('app.color.card_background'))
        .fontColor($r('app.color.primary_text'))
        .onClick(() => {
          this.onChoice('always');
          if (this.controller !== undefined) {
            this.controller.close();
          }
        })

      Button($r('app.string.write_permission_deny'))
        .type(ButtonType.Capsule)
        .width('100%')
        .height(40)
        .backgroundColor($r('app.color.page_background'))
        .fontColor($r('app.color.secondary_text'))
        .onClick(() => {
          this.onChoice('deny');
          if (this.controller !== undefined) {
            this.controller.close();
          }
        })
    }
    .width(320)
    .padding(20)
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
  }
}
