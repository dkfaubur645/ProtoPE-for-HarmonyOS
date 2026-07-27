import { IconButton } from './IconButton';
import { RequirementUiState } from '../viewmodel/RequirementViewModel';
import { RequirementAttachment, RequirementItem } from '../model/RequirementTypes';

type RequirementPanelMode = 'list' | 'create' | 'detail';

const SWIPE_ACTION_ICON_SIZE: number = 18;
const SWIPE_ACTION_BUTTON_SIZE: number = 36;

/** 需求列表面板 + 详情表单（Phase 9，对齐 spec §7.2） */
@Component
export struct RequirementsPanel {
  @ObjectLink uiState: RequirementUiState;
  @Prop refreshKey: number = 0;
  onSelect: (id: string) => void = (_id: string) => {
  };
  onCreatePage: () => void = () => {
  };
  onBackToList: () => void = () => {
  };
  onSave: () => void = () => {
  };
  onDelete: () => void = () => {
  };
  onDeleteItem: (id: string) => void = (_id: string) => {
  };
  onNameChange: (value: string) => void = (_value: string) => {
  };
  onDescriptionChange: (value: string) => void = (_value: string) => {
  };
  onAddAttachment: () => void = () => {
  };
  onRemoveAttachment: (attachmentId: string) => void = (_attachmentId: string) => {
  };

  @State private panelMode: RequirementPanelMode = 'list';

  aboutToUpdate(): void {
    if (this.uiState.isNewDraft && this.uiState.selectedId.length > 0 && this.panelMode === 'list') {
      this.panelMode = 'create';
    }
    if (!this.uiState.isNewDraft && this.uiState.selectedId.length > 0 && this.panelMode === 'create') {
      this.panelMode = 'detail';
    }
    if (this.uiState.selectedId.length === 0 && this.panelMode !== 'list') {
      this.panelMode = 'list';
    }
  }

  @Builder
  RequirementListItem(item: RequirementItem) {
    Column({ space: 4 }) {
      Text(item.name.length > 0 ? item.name : '未命名需求')
        .fontSize(13)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
      Text(`${item.pagePath} · ${item.targetScope}`)
        .fontSize(11)
        .fontColor($r('app.color.secondary_text'))
        .maxLines(1)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .width('100%')
    .padding(10)
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(8)
    .border({ width: 1, color: $r('app.color.divider') })
    .onClick(() => {
      this.onSelect(item.id);
      this.panelMode = 'detail';
    })
  }

  @Builder
  RequirementSwipeActions(item: RequirementItem) {
    Row({ space: 8 }) {
      Button({ type: ButtonType.Circle }) {
        Image($r('app.media.trash'))
          .width(SWIPE_ACTION_ICON_SIZE)
          .height(SWIPE_ACTION_ICON_SIZE)
          .fillColor($r('app.color.danger_text'))
      }
      .width(SWIPE_ACTION_BUTTON_SIZE)
      .height(SWIPE_ACTION_BUTTON_SIZE)
      .backgroundColor('#FFEBEE')
      .onClick(() => {
        this.onDeleteItem(item.id);
      })
    }
    .height('100%')
    .padding({ left: 8, right: 12 })
    .justifyContent(FlexAlign.End)
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  RequirementListRow(item: RequirementItem) {
    if (!this.uiState.isReadOnly) {
      ListItem() {
        this.RequirementListItem(item)
      }
      .swipeAction({
        end: {
          builder: () => {
            this.RequirementSwipeActions(item);
          }
        },
        edgeEffect: SwipeEdgeEffect.Spring
      })
    } else {
      ListItem() {
        this.RequirementListItem(item)
      }
    }
  }

  @Builder
  RequirementForm(showSaveButton: boolean) {
    Column({ space: 10 }) {
      TextInput({ text: this.uiState.draftName, placeholder: $r('app.string.requirements_name_placeholder') })
        .width('100%')
        .enabled(!this.uiState.isReadOnly)
        .onChange((value: string) => {
          this.onNameChange(value);
        })

      Column({ space: 4 }) {
        Text($r('app.string.requirements_scope_label'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
        Text(`${this.uiState.draftScopeLabel} · ${this.uiState.draftPagePath}`)
          .fontSize(12)
          .fontColor($r('app.color.primary_text'))
        Text(`${$r('app.string.requirements_selector_label')} ${this.uiState.draftSelector}`)
          .fontSize(11)
          .fontColor($r('app.color.secondary_text'))
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')

      Text($r('app.string.requirements_description_label'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .alignSelf(ItemAlign.Start)

      TextArea({ text: this.uiState.draftDescription, placeholder: $r('app.string.requirements_description_placeholder') })
        .width('100%')
        .height(120)
        .enabled(!this.uiState.isReadOnly)
        .onChange((value: string) => {
          this.onDescriptionChange(value);
        })

      Column({ space: 6 }) {
        Row() {
          Text($r('app.string.requirements_attachments_label'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .layoutWeight(1)
          if (!this.uiState.isReadOnly) {
            Button($r('app.string.requirements_add_attachment'))
              .type(ButtonType.Capsule)
              .fontSize(11)
              .height(26)
              .padding({ left: 8, right: 8 })
              .backgroundColor($r('app.color.card_background'))
              .fontColor($r('app.color.primary_text'))
              .onClick(() => {
                this.onAddAttachment();
              })
          }
        }
        .width('100%')

        ForEach(this.uiState.draftAttachments, (attachment: RequirementAttachment) => {
          Row({ space: 8 }) {
            Text(attachment.name)
              .fontSize(12)
              .fontColor($r('app.color.primary_text'))
              .layoutWeight(1)
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
            if (!this.uiState.isReadOnly) {
              Button($r('app.string.requirements_remove_attachment'))
                .type(ButtonType.Capsule)
                .fontSize(10)
                .height(24)
                .padding({ left: 6, right: 6 })
                .backgroundColor($r('app.color.card_background'))
                .fontColor($r('app.color.primary_text'))
                .onClick(() => {
                  this.onRemoveAttachment(attachment.id);
                })
            }
          }
          .width('100%')
        }, (attachment: RequirementAttachment) => attachment.id)
      }
      .width('100%')

      if (showSaveButton && !this.uiState.isReadOnly) {
        Button(this.uiState.isDirty ? $r('app.string.requirements_save_dirty') : $r('app.string.requirements_save'))
          .type(ButtonType.Capsule)
          .fontSize(12)
          .height(32)
          .width('100%')
          .backgroundColor($r('app.color.accent'))
          .fontColor(Color.White)
          .onClick(() => {
            this.onSave();
          })
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  FormScrollBody() {
    Scroll() {
      Column() {
        this.RequirementForm(true)
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
    }
    .layoutWeight(1)
    .width('100%')
    .align(Alignment.Top)
    .scrollBar(BarState.Auto)
    .padding({ left: 12, right: 12, top: 4, bottom: 12 })
  }

  @Builder
  ListView() {
    Column() {
      Row({ space: 8 }) {
        Text($r('app.string.requirements_panel_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)
        if (!this.uiState.isReadOnly) {
          Button($r('app.string.requirements_add'))
            .type(ButtonType.Capsule)
            .fontSize(11)
            .height(26)
            .padding({ left: 10, right: 10 })
            .backgroundColor($r('app.color.card_background'))
            .fontColor($r('app.color.primary_text'))
            .border({ width: 1, color: $r('app.color.divider') })
            .onClick(() => {
              this.onCreatePage();
              this.panelMode = 'create';
            })
        }
      }
      .width('100%')
      .padding({ left: 12, right: 12, top: 10, bottom: 6 })

      if (this.uiState.items.length === 0) {
        Column({ space: 6 }) {
          Text($r('app.string.requirements_empty_title'))
            .fontSize(13)
            .fontColor($r('app.color.primary_text'))
          Text($r('app.string.requirements_empty_hint'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
        }
        .width('100%')
        .padding(16)
        .layoutWeight(1)
        .justifyContent(FlexAlign.Center)
      } else {
        List({ space: 8 }) {
          ForEach(this.uiState.items, (item: RequirementItem) => {
            this.RequirementListRow(item)
          }, (item: RequirementItem) => `${item.id}-${this.refreshKey}`)
        }
        .width('100%')
        .layoutWeight(1)
        .padding({ left: 12, right: 12, bottom: 12 })
      }
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  CreateView() {
    Column() {
      Row({ space: 4 }) {
        IconButton({
          icon: $r('sys.media.ohos_ic_public_arrow_left'),
          iconSize: 16,
          buttonSize: 28,
          accessibilityLabel: $r('app.string.requirements_back'),
          action: () => {
            this.onBackToList();
            this.panelMode = 'list';
          }
        })
        Text($r('app.string.requirements_create_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)
      }
      .width('100%')
      .padding({ left: 8, right: 12, top: 8, bottom: 4 })

      this.FormScrollBody()
    }
    .width('100%')
    .height('100%')
    .alignItems(HorizontalAlign.Start)
    .justifyContent(FlexAlign.Start)
  }

  @Builder
  DetailView() {
    Column() {
      Row({ space: 4 }) {
        IconButton({
          icon: $r('sys.media.ohos_ic_public_arrow_left'),
          iconSize: 16,
          buttonSize: 28,
          accessibilityLabel: $r('app.string.requirements_back'),
          action: () => {
            this.onBackToList();
            this.panelMode = 'list';
          }
        })
        Text(this.uiState.draftName.length > 0 ? this.uiState.draftName : $r('app.string.requirements_detail_title'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .layoutWeight(1)
        if (!this.uiState.isReadOnly) {
          IconButton({
            icon: $r('app.media.trash'),
            iconSize: 16,
            buttonSize: 28,
            accessibilityLabel: $r('app.string.requirements_delete'),
            action: () => {
              this.onDelete();
              this.panelMode = 'list';
            }
          })
        }
      }
      .width('100%')
      .padding({ left: 8, right: 8, top: 8, bottom: 4 })

      this.FormScrollBody()
    }
    .width('100%')
    .height('100%')
    .alignItems(HorizontalAlign.Start)
    .justifyContent(FlexAlign.Start)
  }

  build() {
    Column() {
      if (this.panelMode === 'list') {
        this.ListView()
      } else if (this.panelMode === 'create') {
        this.CreateView()
      } else {
        this.DetailView()
      }
    }
    .width('100%')
    .height('100%')
    .alignItems(HorizontalAlign.Start)
    .justifyContent(FlexAlign.Start)
    .backgroundColor($r('app.color.card_background'))
  }
}
