/** 水平拖拽分隔条，用于调整相邻面板宽度 */
@Component
export struct HorizontalResizeHandle {
  onResizeStart: () => void = () => {
  };
  onResizeMove: (offsetX: number) => void = () => {
  };
  onResizeEnd: () => void = () => {
  };
  showDivider: boolean = false;
  hitWidth: number = 10;

  @State private dragging: boolean = false;

  build() {
    Column() {
      if (this.showDivider) {
        Column()
          .width(this.dragging ? 2 : 1)
          .height('100%')
          .backgroundColor(this.dragging ? $r('app.color.accent') : $r('app.color.divider'))
      }
    }
    .width(this.hitWidth)
    .height('100%')
    .justifyContent(FlexAlign.Center)
    .backgroundColor(Color.Transparent)
    .gesture(
      PanGesture({ direction: PanDirection.Horizontal, distance: 1 })
        .onActionStart(() => {
          this.dragging = true;
          this.onResizeStart();
        })
        .onActionUpdate((event: GestureEvent) => {
          this.onResizeMove(event.offsetX);
        })
        .onActionEnd(() => {
          this.dragging = false;
          this.onResizeEnd();
        })
        .onActionCancel(() => {
          this.dragging = false;
          this.onResizeEnd();
        })
    )
  }
}
