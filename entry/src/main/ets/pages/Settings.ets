import { AppNavBar } from '../components/AppNavBar';
import { IconButton } from '../components/IconButton';
import { SettingsContent } from '../components/SettingsContent';
import { SettingsIconButton } from '../components/SettingsIconButton';

@Entry
@Component
struct Settings {
  @Builder
  SettingsNavLeading() {
    Row({ space: 12 }) {
      IconButton({
        icon: $r('sys.media.ohos_ic_public_arrow_left'),
        accessibilityLabel: $r('app.string.dialog_cancel'),
        action: () => {
          this.getUIContext().getRouter().back();
        }
      })
      Text($r('app.string.settings_title'))
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor($r('app.color.primary_text'))
    }
    .alignItems(VerticalAlign.Center)
  }

  build() {
    Column() {
      AppNavBar({
        leading: this.SettingsNavLeading,
        trailing: this.SettingsNavTrailing
      })

      SettingsContent()
        .layoutWeight(1)
        .width('100%')
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.page_background'))
    .alignItems(HorizontalAlign.Start)
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }

  @Builder
  SettingsNavTrailing() {
    SettingsIconButton()
  }
}
