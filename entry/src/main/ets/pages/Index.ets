import { hilog } from '@kit.PerformanceAnalysisKit';
import { BusinessError } from '@kit.BasicServicesKit';
import { RecentProjectEntry } from '../model/ProjectTypes';
import { TemplateLibraryItem } from '../model/TemplateTypes';
import { AppState } from '../viewmodel/AppState';
import { ProjectViewModel } from '../viewmodel/ProjectViewModel';
import { LaunchIntentService } from '../service/LaunchIntentService';
import { SettingsWindowService } from '../service/SettingsWindowService';
import { TemplateLibraryNotifier } from '../service/TemplateLibraryNotifier';
import { WindowChromeService } from '../service/WindowChromeService';
import { AppNavBar } from '../components/AppNavBar';
import { WORKSPACE_OUTER_PADDING, WORKSPACE_PANEL_RADIUS } from '../common/shared/constants';

const TAG: string = 'Index';
const DOMAIN: number = 0x0000;
const INDEX_SIDEBAR_WIDTH: number = 260;
const INDEX_SIDEBAR_BG: string = '#F8F8F8';
const INDEX_CONTENT_BG: string = '#FFFFFF';
const INDEX_CARD_WIDTH: number = 168;
const INDEX_CARD_HEIGHT: number = 104;
const INDEX_CONTENT_PADDING: number = 16;
const INDEX_LIST_RADIUS: number = 12;
const SWIPE_ACTION_ICON_SIZE: number = 18;
const SWIPE_ACTION_BUTTON_SIZE: number = 36;

type IndexMenuId = 'create' | 'open' | 'recent' | 'expert' | 'settings';

@Entry
@Component
struct Index {
  @State appVersion: string = AppState.getInstance().appVersion;
  @State recentProjects: RecentProjectEntry[] = [];
  @State templates: TemplateLibraryItem[] = [];
  @State isLoading: boolean = false;
  @State activeMenu: IndexMenuId = 'create';
  @State hoveredTemplateId: string = '';

  private viewModel: ProjectViewModel = ProjectViewModel.getInstance();
  private templateChangeListener: () => void = () => {
    this.loadTemplates();
  };

  aboutToAppear(): void {
    LaunchIntentService.onPendingPackage(() => {
      this.tryOpenPendingPackage();
    });
    TemplateLibraryNotifier.subscribe(this.templateChangeListener);
    this.loadRecentProjects();
    this.loadTemplates();
    this.tryOpenPendingPackage();
  }

  onPageShow(): void {
    this.loadRecentProjects();
    this.loadTemplates();
    this.tryOpenPendingPackage();
  }

  aboutToDisappear(): void {
    TemplateLibraryNotifier.unsubscribe(this.templateChangeListener);
    LaunchIntentService.clearListeners();
  }

  private loadTemplates(): void {
    this.viewModel.loadTemplateLibrary().then((items: TemplateLibraryItem[]) => {
      this.templates = items;
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'loadTemplates failed: %{public}s', error.message);
    });
  }

  private loadRecentProjects(): void {
    this.viewModel.loadRecentProjects().then((projects: RecentProjectEntry[]) => {
      this.recentProjects = projects;
    }).catch((error: BusinessError) => {
      hilog.error(DOMAIN, TAG, 'loadRecentProjects failed: %{public}d', error.code);
    });
  }

  private showError(message: string): void {
    try {
      this.getUIContext().getPromptAction().showToast({ message: message, duration: 2500 });
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'showToast failed');
    }
  }

  private navigateToWorkspace(): void {
    WindowChromeService.maximizeMainWindow().then(() => {
      return this.getUIContext().getRouter().pushUrl({ url: 'pages/Workspace' });
    }).catch((error: BusinessError) => {
      hilog.error(DOMAIN, TAG, 'navigateToWorkspace failed: %{public}d', error.code);
      this.showError('无法进入工作区');
    });
  }

  private tryOpenPendingPackage(): void {
    const uri = LaunchIntentService.consumePendingPackageUri();
    if (uri.length === 0 || this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.viewModel.importPackageFromUri(uri).then(() => {
      this.isLoading = false;
      this.loadRecentProjects();
      this.navigateToWorkspace();
    }).catch((error: Error) => {
      this.isLoading = false;
      hilog.error(DOMAIN, TAG, 'open pending package failed: %{public}s', error.message);
      this.showError(error.message.length > 0 ? error.message : '打开项目包失败');
    });
  }

  private handleCreateBlankProject(): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.viewModel.createBlankProject().then(() => {
      this.isLoading = false;
      this.navigateToWorkspace();
    }).catch((error: Error) => {
      this.isLoading = false;
      hilog.error(DOMAIN, TAG, 'createBlankProject failed: %{public}s', error.message);
      this.showError(error.message.length > 0 ? error.message : '创建项目失败');
    });
  }

  private handleCreateFromTemplate(templateId: string): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.viewModel.createProjectFromTemplate(templateId).then(() => {
      this.isLoading = false;
      this.navigateToWorkspace();
    }).catch((error: Error) => {
      this.isLoading = false;
      this.showError(error.message.length > 0 ? error.message : '基于模板创建失败');
    });
  }

  private handleOpenProject(): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.viewModel.pickAndImportPackage().then((meta) => {
      this.isLoading = false;
      if (meta !== null) {
        this.navigateToWorkspace();
      }
    }).catch((error: Error) => {
      this.isLoading = false;
      hilog.error(DOMAIN, TAG, 'openProject failed: %{public}s', error.message);
      this.showError(error.message.length > 0 ? error.message : '打开项目失败');
    });
  }

  private handleOpenRecent(entry: RecentProjectEntry): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.viewModel.openProject(entry.path).then(() => {
      this.isLoading = false;
      this.navigateToWorkspace();
    }).catch((error: Error) => {
      this.isLoading = false;
      hilog.error(DOMAIN, TAG, 'openRecent failed: %{public}s', error.message);
      this.showError(error.message.length > 0 ? error.message : '打开项目失败');
    });
  }

  private handleRemoveRecent(entry: RecentProjectEntry): void {
    this.viewModel.removeRecentProject(entry.path).then(() => {
      this.loadRecentProjects();
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'removeRecent failed: %{public}s', error.message);
      this.showError('移除最近项目记录失败');
    });
  }

  private handleOpenExpertChat(): void {
    this.getUIContext().getRouter().pushUrl({ url: 'pages/ExpertChat' }).catch((error: BusinessError) => {
      hilog.error(DOMAIN, TAG, 'navigate expert chat failed: %{public}d', error.code);
      this.showError('无法打开专家沟通');
    });
  }

  private handleOpenSettings(): void {
    SettingsWindowService.open().then((opened: boolean) => {
      if (!opened) {
        this.getUIContext().getRouter().pushUrl({ url: 'pages/Settings' }).catch((error: BusinessError) => {
          hilog.error(DOMAIN, TAG, 'navigate settings failed: %{public}d', error.code);
          this.showError('无法打开设置');
        });
      }
    }).catch((error: Error) => {
      hilog.warn(DOMAIN, TAG, 'open settings window failed: %{public}s', error.message);
      this.getUIContext().getRouter().pushUrl({ url: 'pages/Settings' }).catch((error: BusinessError) => {
        hilog.error(DOMAIN, TAG, 'navigate settings failed: %{public}d', error.code);
        this.showError('无法打开设置');
      });
    });
  }

  private handleMenuSelect(menuId: IndexMenuId): void {
    if (menuId === 'open') {
      this.handleOpenProject();
      return;
    }
    if (menuId === 'expert') {
      this.handleOpenExpertChat();
      return;
    }
    if (menuId === 'settings') {
      this.handleOpenSettings();
      return;
    }
    this.activeMenu = menuId;
  }

  private formatRecentTime(iso: string): string {
    if (iso.length === 0) {
      return '';
    }
    const date = new Date(iso);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const hours = date.getHours();
    const minutes = date.getMinutes();
    const pad = (n: number): string => n < 10 ? `0${n}` : `${n}`;
    return `${month}/${day} ${pad(hours)}:${pad(minutes)}`;
  }

  @Builder
  SideMenuItem(label: ResourceStr, menuId: IndexMenuId) {
    Row() {
      Text(label)
        .fontSize(15)
        .fontColor(this.activeMenu === menuId ? '#000000' : $r('app.color.secondary_text'))
        .fontWeight(this.activeMenu === menuId ? FontWeight.Medium : FontWeight.Normal)
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 12, bottom: 12 })
    .backgroundColor(this.activeMenu === menuId ? '#FFFFFF' : Color.Transparent)
    .borderRadius(8)
    .margin({ left: 12, right: 12 })
    .onClick(() => {
      this.handleMenuSelect(menuId);
    })
  }

  @Builder
  BlankProjectCard() {
    Column() {
      Text('+')
        .fontSize(32)
        .fontWeight(FontWeight.Lighter)
        .fontColor($r('app.color.secondary_text'))
      Text($r('app.string.index_blank_card_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .margin({ top: 8 })
        .textAlign(TextAlign.Center)
    }
    .width(INDEX_CARD_WIDTH)
    .height(INDEX_CARD_HEIGHT)
    .justifyContent(FlexAlign.Center)
    .alignItems(HorizontalAlign.Center)
    .padding({ left: 14, right: 14 })
    .backgroundColor('#FFFFFF')
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider'), style: BorderStyle.Dashed })
    .shadow({
      radius: 8,
      color: '#08000000',
      offsetX: 0,
      offsetY: 2
    })
    .enabled(!this.isLoading)
    .onClick(() => {
      this.handleCreateBlankProject();
    })
  }

  @Builder
  TemplateCard(template: TemplateLibraryItem, isHovered: boolean) {
    Stack() {
      Column() {
        Text(template.name.length > 0 ? template.name : $r('app.string.index_template_unnamed'))
          .fontSize(15)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .maxLines(2)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
          .width('100%')
        Text(`${template.fileCount} 个文件`)
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .margin({ top: 8 })
      }
      .width('100%')
      .height('100%')
      .alignItems(HorizontalAlign.Start)
      .align(Alignment.TopStart)

      if (isHovered) {
        Image($r('app.media.arrow_right'))
          .width(16)
          .height(16)
          .align(Alignment.BottomEnd)
      }
    }
    .width(INDEX_CARD_WIDTH)
    .height(INDEX_CARD_HEIGHT)
    .padding({ left: 14, right: 14, top: 14, bottom: 14 })
    .backgroundColor('#FFFFFF')
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
    .shadow({
      radius: 8,
      color: '#08000000',
      offsetX: 0,
      offsetY: 2
    })
    .enabled(!this.isLoading)
    .onClick(() => {
      this.handleCreateFromTemplate(template.id);
    })
  }

  @Builder
  RecentProjectItem(entry: RecentProjectEntry) {
    Row({ space: 12 }) {
      Column({ space: 4 }) {
        Text(entry.name)
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
        Text(entry.path)
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .maxLines(1)
          .textOverflow({ overflow: TextOverflow.Ellipsis })
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Text(this.formatRecentTime(entry.lastOpenedAt))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
    }
    .width('100%')
    .padding({ left: 16, right: 16, top: 12, bottom: 12 })
    .backgroundColor('#FAFAFA')
    .borderRadius(8)
    .border({ width: 1, color: $r('app.color.divider') })
    .enabled(!this.isLoading)
    .onClick(() => {
      this.handleOpenRecent(entry);
    })
  }

  @Builder
  RecentProjectSwipeActions(entry: RecentProjectEntry) {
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
        this.handleRemoveRecent(entry);
      })
    }
    .height('100%')
    .padding({ left: 8, right: 12 })
    .justifyContent(FlexAlign.End)
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  CreateProjectPanel() {
    Scroll() {
      Column({ space: 24 }) {
        Column({ space: 12 }) {
          Text($r('app.string.index_create_blank_section'))
            .fontSize(16)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .width('100%')
          this.BlankProjectCard()
        }
        .alignItems(HorizontalAlign.Start)
        .width('100%')

        Column({ space: 12 }) {
          Text($r('app.string.index_create_template_section'))
            .fontSize(16)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .width('100%')

          if (this.templates.length === 0) {
            Text($r('app.string.settings_template_empty'))
              .fontSize(13)
              .fontColor($r('app.color.secondary_text'))
          } else {
            Flex({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.Start }) {
              ForEach(this.templates, (template: TemplateLibraryItem) => {
                Column() {
                  this.TemplateCard(template, this.hoveredTemplateId === template.id)
                }
                .margin({ right: 16, bottom: 16 })
                .onHover((isHover: boolean) => {
                  if (isHover) {
                    this.hoveredTemplateId = template.id;
                  } else if (this.hoveredTemplateId === template.id) {
                    this.hoveredTemplateId = '';
                  }
                })
              }, (template: TemplateLibraryItem) => `${template.id}-${template.fileCount}-${template.updatedAt}`)
            }
            .width('100%')
          }
        }
        .alignItems(HorizontalAlign.Start)
        .width('100%')
      }
      .width('100%')
      .padding({
        left: INDEX_CONTENT_PADDING,
        right: INDEX_CONTENT_PADDING,
        top: INDEX_CONTENT_PADDING,
        bottom: INDEX_CONTENT_PADDING
      })
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .align(Alignment.Top)
    .scrollBar(BarState.Auto)
  }

  @Builder
  RecentFilesPanel() {
    Column({ space: 12 }) {
      Text($r('app.string.index_recent_title'))
        .fontSize(16)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')

      if (this.recentProjects.length === 0) {
        Column() {
          Text($r('app.string.index_recent_empty'))
            .fontSize(14)
            .fontColor($r('app.color.secondary_text'))
            .textAlign(TextAlign.Center)
        }
        .width('100%')
        .layoutWeight(1)
        .justifyContent(FlexAlign.Center)
      } else {
        Column() {
          List({ space: 8 }) {
            ForEach(this.recentProjects, (entry: RecentProjectEntry) => {
              ListItem() {
                this.RecentProjectItem(entry)
              }
              .swipeAction({
                end: {
                  builder: () => {
                    this.RecentProjectSwipeActions(entry);
                  }
                },
                edgeEffect: SwipeEdgeEffect.Spring
              })
            }, (entry: RecentProjectEntry) => entry.path)
          }
          .width('100%')
          .height('100%')
          .scrollBar(BarState.Auto)
        }
        .layoutWeight(1)
        .width('100%')
        .borderRadius(INDEX_LIST_RADIUS)
        .clip(true)
      }
    }
    .width('100%')
    .height('100%')
    .padding({
      left: INDEX_CONTENT_PADDING,
      right: INDEX_CONTENT_PADDING,
      top: INDEX_CONTENT_PADDING,
      bottom: INDEX_CONTENT_PADDING
    })
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  RightContentPanel() {
    if (this.activeMenu === 'create') {
      this.CreateProjectPanel()
    } else if (this.activeMenu === 'recent') {
      this.RecentFilesPanel()
    }
  }

  @Builder
  IndexSidebar() {
    Column({ space: 4 }) {
      Column({ space: 6 }) {
        Text($r('app.string.index_title'))
          .fontSize(28)
          .fontWeight(FontWeight.Bold)
          .fontColor('#000000')
        Text(`v${this.appVersion}`)
          .fontSize(13)
          .fontColor($r('app.color.secondary_text'))
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
      .padding({ left: 28, right: 16, top: 0, bottom: 12 })

      this.SideMenuItem($r('app.string.index_menu_create'), 'create')
      this.SideMenuItem($r('app.string.index_menu_open'), 'open')
      this.SideMenuItem($r('app.string.index_menu_recent'), 'recent')
      this.SideMenuItem($r('app.string.index_menu_expert'), 'expert')
      this.SideMenuItem($r('app.string.index_menu_settings'), 'settings')
    }
    .width(INDEX_SIDEBAR_WIDTH)
    .height('100%')
    .alignItems(HorizontalAlign.Start)
    .backgroundColor(INDEX_SIDEBAR_BG)
  }

  build() {
    Stack() {
      Column() {
        AppNavBar()

        Row() {
          this.IndexSidebar()

          Column() {
            Column() {
              this.RightContentPanel()
            }
            .width('100%')
            .layoutWeight(1)
            .backgroundColor(INDEX_CONTENT_BG)
            .borderRadius(WORKSPACE_PANEL_RADIUS)
            .clip(true)
          }
          .layoutWeight(1)
          .height('100%')
          .padding({ right: WORKSPACE_OUTER_PADDING, bottom: WORKSPACE_OUTER_PADDING })
        }
        .layoutWeight(1)
        .width('100%')
        .alignItems(VerticalAlign.Top)
      }
      .width('100%')
      .height('100%')
      .backgroundColor(INDEX_SIDEBAR_BG)

      if (this.isLoading) {
        Column() {
          LoadingProgress()
            .width(36)
            .height(36)
            .color($r('app.color.accent'))
        }
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
        .backgroundColor('#66000000')
      }
    }
    .width('100%')
    .height('100%')
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
