import { IconButton } from './IconButton';
import { PreviewUiState } from '../model/PreviewTypes';
import { PreviewService } from '../service/PreviewService';
import { PreviewViewModel } from '../viewmodel/PreviewViewModel';

/** 预览区顶栏（与预览内容同处一张白色圆角卡片内） */
@Component
export struct PreviewToolbar {
  @ObjectLink previewState: PreviewUiState;
  @Prop showRequirementToolbar: boolean = false;
  onAddRequirementFromContext: () => void = () => {
  };
  onOpenInBrowser: () => void = () => {
  };

  private previewVm: PreviewViewModel = PreviewViewModel.getInstance();

  private canOpenInBrowser(): boolean {
    return PreviewService.hasPreviewPageTarget(this.previewState.projectRoot, this.previewState.pagePath);
  }

  private getToolbarPageLabel(): ResourceStr {
    if (this.previewState.pagePath.length > 0) {
      return this.previewState.pagePath;
    }
    return $r('app.string.preview_empty_page_label');
  }

  @Builder
  IconCapsuleButton(icon: Resource, label: ResourceStr, active: boolean, action: () => void) {
    Button({ type: ButtonType.Capsule, stateEffect: true }) {
      Row({ space: 4 }) {
        SymbolGlyph(icon)
          .fontSize(14)
          .fontColor([active ? Color.White : $r('app.color.primary_text')])
        Text(label)
          .fontSize(11)
          .fontColor(active ? Color.White : $r('app.color.primary_text'))
      }
    }
    .height(28)
    .padding({ left: 10, right: 10 })
    .backgroundColor(active ? $r('app.color.accent') : $r('app.color.card_background'))
    .border({ width: 1, color: active ? $r('app.color.accent') : $r('app.color.divider') })
    .onClick(action)
  }

  build() {
    Row({ space: 8 }) {
      Text(this.getToolbarPageLabel())
        .fontSize(12)
        .fontColor($r('app.color.primary_text'))
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
        .layoutWeight(1)
      if (this.showRequirementToolbar) {
        this.IconCapsuleButton(
          $r('sys.symbol.scope'),
          $r('app.string.preview_tool_select'),
          this.previewState.selectElementMode,
          () => {
            this.previewVm.toggleSelectElementMode();
          }
        )
        this.IconCapsuleButton(
          $r('sys.symbol.plus'),
          $r('app.string.preview_tool_add'),
          false,
          () => {
            this.onAddRequirementFromContext();
          }
        )
        this.IconCapsuleButton(
          $r('sys.symbol.mappin_and_rectangle'),
          $r('app.string.preview_tool_mark'),
          this.previewState.requirementMarkersVisible,
          () => {
            this.previewVm.toggleRequirementMarkers();
          }
        )
      }
      if (this.previewState.hasOverride) {
        Text($r('app.string.preview_override_badge'))
          .fontSize(10)
          .fontColor('#E65100')
          .padding({ left: 6, right: 6, top: 2, bottom: 2 })
          .backgroundColor('#FFF3E0')
          .borderRadius(4)
      }
      IconButton({
        icon: $r('app.media.share'),
        isEnabled: this.canOpenInBrowser(),
        accessibilityLabel: $r('app.string.filetree_open_in_browser'),
        action: () => {
          this.onOpenInBrowser();
        }
      })
      IconButton({
        icon: $r('sys.symbol.arrow_clockwise'),
        useSymbol: true,
        isEnabled: this.canOpenInBrowser(),
        accessibilityLabel: $r('app.string.preview_refresh'),
        action: () => {
          this.previewVm.refreshPreview();
        }
      })
    }
    .width('100%')
    .height(36)
    .padding({ top: 8 })
    .backgroundColor(Color.Transparent)
  }
}
