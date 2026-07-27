import { IconButton } from './IconButton';
import { PreviewService } from '../service/PreviewService';
import { getFileKindIconResource } from '../common/shared/fileRules';
import { FileTreeNode, FileTreeUiState } from '../model/FileTreeTypes';

const FILE_ROW_MENU_SLOT: number = 28;

/** 递归文件树节点行 */
@Component
export struct FileTreeNodeView {
  @ObjectLink node: FileTreeNode;
  @Prop expandedPaths: string[] = [];
  @Prop depth: number = 0;
  @Prop isReadOnly: boolean = false;
  onNodeSelect: (relativePath: string) => void = (_path: string) => {
  };
  onNodeOpen: (relativePath: string) => void = (_path: string) => {
  };
  onNodeToggle: (relativePath: string) => void = (_path: string) => {
  };
  onOpenInBrowser: (relativePath: string) => void = (_path: string) => {
  };
  onRenameNode: (relativePath: string) => void = (_path: string) => {
  };
  onDeleteNode: (relativePath: string) => void = (_path: string) => {
  };

  @State private isHovered: boolean = false;
  private lastClickPath: string = '';
  private lastClickAt: number = 0;

  private isExpanded(): boolean {
    for (let i = 0; i < this.expandedPaths.length; i++) {
      if (this.expandedPaths[i] === this.node.relativePath) {
        return true;
      }
    }
    return false;
  }

  private isFolderKind(): boolean {
    return this.node.isDirectory || this.node.kind === 'folder';
  }

  private canOpenInBrowser(): boolean {
    return PreviewService.isPreviewableHtml(this.node.relativePath);
  }

  private hasRowMenu(): boolean {
    return this.canOpenInBrowser() || !this.isReadOnly;
  }

  private handleRowClick(): void {
    const now = Date.now();
    if (this.lastClickPath === this.node.relativePath && now - this.lastClickAt < 360) {
      if (!this.node.isDirectory) {
        this.onNodeOpen(this.node.relativePath);
      }
      this.lastClickPath = '';
      this.lastClickAt = 0;
      return;
    }
    this.lastClickPath = this.node.relativePath;
    this.lastClickAt = now;
    this.onNodeSelect(this.node.relativePath);
    if (this.node.isDirectory) {
      this.onNodeToggle(this.node.relativePath);
    }
  }

  @Builder
  KindIcon() {
    if (this.isFolderKind()) {
      SymbolGlyph(getFileKindIconResource('folder'))
        .fontSize(16)
        .fontColor([$r('app.color.secondary_text')])
    } else if (this.node.kind === 'html' || this.node.kind === 'css' || this.node.kind === 'js') {
      Image(getFileKindIconResource(this.node.kind))
        .width(16)
        .height(16)
        .fillColor($r('app.color.secondary_text'))
    } else {
      SymbolGlyph(getFileKindIconResource(this.node.kind))
        .fontSize(16)
        .fontColor([$r('app.color.secondary_text')])
    }
  }

  @LocalBuilder
  FileNodeMenuBuilder() {
    Menu() {
      MenuItem({ content: $r('app.string.filetree_open_in_browser') })
        .enabled(this.canOpenInBrowser())
        .onClick(() => {
          this.onOpenInBrowser(this.node.relativePath);
        })
      MenuItem({ content: $r('app.string.filetree_rename') })
        .enabled(!this.isReadOnly)
        .onClick(() => {
          this.onRenameNode(this.node.relativePath);
        })
      MenuItem({ content: $r('app.string.filetree_delete') })
        .enabled(!this.isReadOnly)
        .onClick(() => {
          this.onDeleteNode(this.node.relativePath);
        })
    }
  }

  private getNodeLabel(): string {
    if (this.node.displayName.length > 0) {
      return this.node.displayName;
    }
    return this.node.name;
  }

  build() {
    Column() {
      Row({ space: 4 }) {
        Blank().width(this.depth * 12)

        if (this.node.isDirectory) {
          SymbolGlyph(this.isExpanded() ? $r('sys.symbol.chevron_down') : $r('sys.symbol.chevron_right'))
            .fontSize(12)
            .fontColor([$r('app.color.secondary_text')])
            .width(12)
            .onClick(() => {
              this.onNodeToggle(this.node.relativePath);
            })
        } else {
          Blank().width(12)
        }

        this.KindIcon()

        Text(this.getNodeLabel())
          .fontSize(13)
          .fontColor(this.node.isSelected ? $r('app.color.accent') : $r('app.color.primary_text'))
          .fontWeight(this.node.isSelected ? FontWeight.Medium : FontWeight.Normal)
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .layoutWeight(1)
          .onClick(() => {
            this.handleRowClick();
          })

        if (this.hasRowMenu()) {
          Row() {
            IconButton({
              icon: $r('sys.media.ohos_ic_public_more'),
              iconSize: 14,
              buttonSize: 24,
              hasMenu: true,
              menuBuilder: this.FileNodeMenuBuilder,
              accessibilityLabel: $r('app.string.filetree_row_more'),
              action: () => {
              }
            })
          }
          .width(FILE_ROW_MENU_SLOT)
          .height(FILE_ROW_MENU_SLOT)
          .justifyContent(FlexAlign.Center)
          .visibility(this.isHovered ? Visibility.Visible : Visibility.Hidden)
        }
      }
      .width('100%')
      .height(32)
      .padding({ left: 4, right: 4 })
      .backgroundColor(this.node.isSelected ? $r('app.color.tree_selected') : Color.Transparent)
      .borderRadius(4)
      .onHover((isHover: boolean) => {
        this.isHovered = isHover;
      })

      if (this.node.isDirectory && this.isExpanded()) {
        ForEach(this.node.children, (child: FileTreeNode) => {
          FileTreeNodeView({
            node: child,
            expandedPaths: this.expandedPaths,
            depth: this.depth + 1,
            isReadOnly: this.isReadOnly,
            onNodeSelect: this.onNodeSelect,
            onNodeOpen: this.onNodeOpen,
            onNodeToggle: this.onNodeToggle,
            onOpenInBrowser: this.onOpenInBrowser,
            onRenameNode: this.onRenameNode,
            onDeleteNode: this.onDeleteNode
          })
        }, (child: FileTreeNode) => `${child.relativePath}_${child.name}`)
      }
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
  }
}

/** 资源管理器面板（递归渲染） */
@Component
export struct FileTreePanel {
  @ObjectLink uiState: FileTreeUiState;
  @Prop refreshKey: number = 0;
  onNodeSelect: (relativePath: string) => void = (_path: string) => {
  };
  onNodeOpen: (relativePath: string) => void = (_path: string) => {
  };
  onNodeToggle: (relativePath: string) => void = (_path: string) => {
  };
  onOpenInBrowser: (relativePath: string) => void = (_path: string) => {
  };
  onRenameNode: (relativePath: string) => void = (_path: string) => {
  };
  onDeleteNode: (relativePath: string) => void = (_path: string) => {
  };

  build() {
    Column() {
      if (this.uiState.isLoading && this.uiState.rootNode.children.length === 0) {
        LoadingProgress()
          .width(24)
          .height(24)
          .color($r('app.color.accent'))
          .margin({ top: 16 })
      } else if (this.uiState.rootNode.children.length === 0) {
        Text($r('app.string.workspace_no_files'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .padding(12)
          .alignSelf(ItemAlign.Start)
      } else {
        Scroll() {
          Column() {
            ForEach(this.uiState.rootNode.children, (child: FileTreeNode) => {
              FileTreeNodeView({
                node: child,
                expandedPaths: this.uiState.expandedRelativePaths,
                depth: 0,
                isReadOnly: this.uiState.isReadOnly,
                onNodeSelect: this.onNodeSelect,
                onNodeOpen: this.onNodeOpen,
                onNodeToggle: this.onNodeToggle,
                onOpenInBrowser: this.onOpenInBrowser,
                onRenameNode: this.onRenameNode,
                onDeleteNode: this.onDeleteNode
              })
            }, (child: FileTreeNode) => `${child.relativePath}_${this.uiState.treeRevision}_${this.refreshKey}`)
          }
          .width('100%')
          .alignItems(HorizontalAlign.Start)
          .justifyContent(FlexAlign.Start)
          .padding({ left: 4, right: 4, top: 4, bottom: 8 })
        }
        .width('100%')
        .layoutWeight(1)
        .align(Alignment.Top)
        .scrollBar(BarState.Auto)
      }
    }
    .width('100%')
    .height('100%')
    .justifyContent(FlexAlign.Start)
    .alignItems(HorizontalAlign.Start)
  }
}
