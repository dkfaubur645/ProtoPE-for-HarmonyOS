import { IconButton } from '../components/IconButton';
import { SettingsContent } from '../components/SettingsContent';
import { PAGE_BACKGROUND_COLOR } from '../common/shared/constants';
import { SettingsWindowService } from '../service/SettingsWindowService';

/** 设置子窗口页面（由 SettingsWindowService 加载） */
@Entry
@Component
struct SettingsWindow {
  build() {
    Column() {
      Row({ space: 8 }) {
        Text($r('app.string.settings_title'))
          .fontSize(18)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)

        IconButton({
          icon: $r('sys.media.ohos_ic_public_cancel'),
          accessibilityLabel: $r('app.string.dialog_close'),
          action: () => {
            SettingsWindowService.close().catch(() => {
            });
          }
        })
      }
      .width('100%')
      .padding({ left: 4, right: 4, bottom: 8 })

      SettingsContent({ compact: true })
        .layoutWeight(1)
        .width('100%')
    }
    .width('100%')
    .height('100%')
    .padding(8)
    .backgroundColor(PAGE_BACKGROUND_COLOR)
    .shadow({
      radius: 20,
      color: '#05000000',
      offsetX: 0,
      offsetY: 4
    })
  }
}
