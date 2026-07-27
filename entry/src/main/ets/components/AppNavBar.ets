import { WindowChromeService } from '../service/WindowChromeService';
import { TitleButtonReserve } from './TitleButtonReserve';
import { APP_NAV_BAR_HEIGHT } from '../common/shared/constants';

export { APP_NAV_BAR_HEIGHT };

/**
 * 统一顶栏：左侧内容 | 右侧操作 | 系统三键避让区。
 * 2in1 模式下系统三键由窗口 decor 绘制，本组件仅预留右侧空间。
 */
@Component
export struct AppNavBar {
  @BuilderParam leading: () => void = this.defaultSlot;
  @BuilderParam trailing: () => void = this.defaultSlot;
  enableWindowDrag: boolean = true;

  @Builder
  defaultSlot() {
  }

  build() {
    Row({ space: 8 }) {
      Row() {
        this.leading();
      }
      .layoutWeight(1)
      .height(APP_NAV_BAR_HEIGHT)
      .alignItems(VerticalAlign.Center)
      .gesture(
        PanGesture({ direction: PanDirection.Horizontal, distance: 1 })
          .onActionStart(() => {
            if (this.enableWindowDrag) {
              WindowChromeService.startMovingWindow();
            }
          })
      )

      Row() {
        this.trailing();
      }
      .height(APP_NAV_BAR_HEIGHT)
      .alignItems(VerticalAlign.Center)

      TitleButtonReserve()
    }
    .width('100%')
    .height(APP_NAV_BAR_HEIGHT)
    .padding({ left: 8, right: 0 })
    .backgroundColor($r('app.color.page_background'))
    .alignItems(VerticalAlign.Center)
  }
}
