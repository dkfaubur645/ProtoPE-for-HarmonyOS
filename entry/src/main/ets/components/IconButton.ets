import { WINDOW_DECOR_BUTTON_SIZE, WINDOW_DECOR_ICON_SIZE } from '../common/shared/constants';

/** 统一图标按钮：HarmonyOS 官方图标 + 悬浮/点击/焦点浅灰圆角背景（#000000 5%） */
@Component
export struct IconButton {
  @Prop icon: Resource = $r('sys.media.ohos_ic_public_more');
  @Prop useSymbol: boolean = false;
  @Prop iconSize: number = WINDOW_DECOR_ICON_SIZE;
  @Prop buttonSize: number = WINDOW_DECOR_BUTTON_SIZE;
  @Prop isEnabled: boolean = true;
  @Prop hasMenu: boolean = false;
  @Prop isActive: boolean = false;
  @Prop isMuted: boolean = false;
  @Prop accessibilityLabel: ResourceStr = '';
  action: () => void = () => {
  };
  @BuilderParam menuBuilder: () => void = this.defaultMenuBuilder;

  @State private isHovered: boolean = false;
  @State private isPressed: boolean = false;
  @State private isFocused: boolean = false;

  @Builder
  defaultMenuBuilder() {
  }

  private getBackgroundColor(): ResourceColor {
    if (!this.isEnabled) {
      return Color.Transparent;
    }
    if (this.isPressed || this.isHovered || this.isFocused) {
      return '#0D000000';
    }
    return Color.Transparent;
  }

  private getIconColor(): ResourceColor {
    if (!this.isEnabled) {
      return $r('app.color.secondary_text');
    }
    if (this.isActive) {
      return '#000000';
    }
    if (this.isMuted) {
      return $r('app.color.secondary_text');
    }
    return $r('app.color.primary_text');
  }

  @Builder
  IconContent() {
    if (this.useSymbol) {
      SymbolGlyph(this.icon)
        .fontSize(this.iconSize)
        .fontColor([this.getIconColor()])
    } else {
      Image(this.icon)
        .width(this.iconSize)
        .height(this.iconSize)
        .fillColor(this.getIconColor())
    }
  }

  build() {
    Stack({ alignContent: Alignment.Center }) {
      this.IconContent()
    }
    .width(this.buttonSize)
    .height(this.buttonSize)
    .borderRadius(8)
    .backgroundColor(this.getBackgroundColor())
    .opacity(this.isEnabled ? 1 : 0.45)
    .focusable(true)
    .onClick(() => {
      if (this.isEnabled) {
        this.action();
      }
    })
    .onHover((isHover: boolean) => {
      this.isHovered = isHover;
    })
    .onTouch((event: TouchEvent) => {
      if (event.type === TouchType.Down) {
        this.isPressed = true;
      } else if (event.type === TouchType.Up || event.type === TouchType.Cancel) {
        this.isPressed = false;
      }
    })
    .onFocus(() => {
      this.isFocused = true;
    })
    .onBlur(() => {
      this.isFocused = false;
    })
    .bindMenu(this.hasMenu ? this.menuBuilder : this.defaultMenuBuilder)
  }
}
