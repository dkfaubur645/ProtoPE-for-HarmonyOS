import { APP_NAV_BAR_HEIGHT } from '../common/shared/constants';
import { WindowChromeService } from '../service/WindowChromeService';

/** 导航栏右侧占位，避让系统绘制的窗口三键区域 */
@Component
export struct TitleButtonReserve {
  @State private reserveWidth: number = 0;

  aboutToAppear(): void {
    this.syncWidth();
    WindowChromeService.onTitleButtonRectChanged(() => {
      this.syncWidth();
    });
    WindowChromeService.onChromeStateChanged(() => {
      this.syncWidth();
    });
  }

  onPageShow(): void {
    this.syncWidth();
  }

  private syncWidth(): void {
    this.reserveWidth = WindowChromeService.getTitleButtonReserveWidth();
  }

  build() {
    Blank()
      .width(this.reserveWidth)
      .height(APP_NAV_BAR_HEIGHT)
      .visibility(this.reserveWidth > 0 ? Visibility.Visible : Visibility.None)
  }
}
