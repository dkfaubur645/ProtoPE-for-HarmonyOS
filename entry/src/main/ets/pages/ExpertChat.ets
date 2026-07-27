import { hilog } from '@kit.PerformanceAnalysisKit';
import { ExpertChatPanel } from '../components/ExpertChatPanel';
import { ExpertConversationSidebar } from '../components/ExpertConversationSidebar';
import { APP_NAV_BAR_HEIGHT } from '../components/AppNavBar';
import { IconButton } from '../components/IconButton';
import { SettingsIconButton } from '../components/SettingsIconButton';
import { TitleButtonReserve } from '../components/TitleButtonReserve';
import {
  WORKSPACE_OUTER_PADDING,
  WORKSPACE_PANEL_GAP,
  WORKSPACE_PANEL_RADIUS
} from '../common/shared/constants';
import { ExpertMessageActionService } from '../service/ExpertMessageActionService';
import { AppConfigNotifier } from '../service/AppConfigNotifier';
import { AIConfigStore } from '../service/AIConfigStore';
import { WindowChromeService } from '../service/WindowChromeService';
import {
  ExpertChatMessage,
  ExpertConversation,
  ExpertProfile
} from '../model/ExpertTypes';
import { ExpertChatViewModel } from '../viewmodel/ExpertChatViewModel';

const TAG: string = 'ExpertChat';
const DOMAIN: number = 0x0000;
const SIDEBAR_WIDTH: number = 280;
const SIDEBAR_ANIMATION: AnimateParam = { duration: 260, curve: Curve.EaseInOut };

@Entry
@Component
struct ExpertChat {
  @State messages: ExpertChatMessage[] = [];
  @State conversations: ExpertConversation[] = [];
  @State activeConversationId: string = '';
  @State experts: ExpertProfile[] = [];
  @State isStreaming: boolean = false;
  @State webSearchEnabled: boolean = false;
  @State sidebarVisible: boolean = true;
  @State inputDraft: string = '';
  @State refreshKey: number = 0;
  @State streamRevision: number = 0;
  @State streamTailLength: number = 0;

  private viewModel: ExpertChatViewModel = ExpertChatViewModel.getInstance();
  private configChangeListener: () => void = () => {
    AIConfigStore.reload().catch((error: Error) => {
      hilog.warn(DOMAIN, TAG, 'reload config failed: %{public}s', error.message);
    });
  };

  aboutToAppear(): void {
    AppConfigNotifier.subscribe(this.configChangeListener);
    this.viewModel.clearUiListeners();
    this.viewModel.onUiChanged(() => {
      this.syncExpertUi();
    });
    this.viewModel.start().then(() => {
      this.syncExpertUi();
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'start failed: %{public}s', error.message);
      this.showToast(error.message.length > 0 ? error.message : '加载专家对话失败');
    });
  }

  onPageShow(): void {
    AIConfigStore.reload().then(() => {
      return Promise.all([
        this.viewModel.reloadExperts(),
        this.viewModel.reloadConversations()
      ]);
    }).then(() => {
      this.syncExpertUi();
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'reload expert chat failed: %{public}s', error.message);
    });
  }

  aboutToDisappear(): void {
    AppConfigNotifier.unsubscribe(this.configChangeListener);
    this.viewModel.stop();
  }

  private syncExpertUi(): void {
    const state = this.viewModel.uiState;
    this.messages = state.messages.slice();
    this.conversations = state.conversations.slice();
    this.activeConversationId = state.activeConversationId;
    this.experts = state.experts.slice();
    this.isStreaming = state.isStreaming;
    this.webSearchEnabled = state.webSearchEnabled;
    this.sidebarVisible = state.sidebarVisible;
    this.inputDraft = state.inputDraft;
    this.refreshKey = state.revision;
    this.streamRevision = state.streamRevision;
    this.streamTailLength = ExpertChat.resolveStreamTailLength(state.messages);
  }

  private static resolveStreamTailLength(messages: ExpertChatMessage[]): number {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message.role === 'assistant' && message.kind === 'message' && message.isStreaming) {
        return message.content.length;
      }
    }
    return 0;
  }

  private showToast(message: ResourceStr): void {
    try {
      this.getUIContext().getPromptAction().showToast({ message: message, duration: 2500 });
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'showToast failed');
    }
  }

  private handleSend(text: string): Promise<void> {
    return this.viewModel.sendMessage(text).then(() => {
      this.syncExpertUi();
    }).catch((error: Error) => {
      this.syncExpertUi();
      const message = error.message.length > 0 ? error.message : '发送失败';
      this.showToast(message);
    });
  }

  private handleCopyMessage(content: string): void {
    ExpertMessageActionService.copyToClipboard(content).then(() => {
      this.showToast($r('app.string.expert_message_copied'));
    }).catch((error: Error) => {
      this.showToast(error.message.length > 0 ? error.message : '复制失败');
    });
  }

  private handleDownloadMessage(content: string): void {
    let title = '专家回复';
    for (let i = 0; i < this.conversations.length; i++) {
      if (this.conversations[i].id === this.activeConversationId &&
        this.conversations[i].title.length > 0) {
        title = this.conversations[i].title;
        break;
      }
    }
    ExpertMessageActionService.downloadMarkdown(content, title).then((saved: boolean) => {
      if (saved) {
        this.showToast($r('app.string.expert_message_downloaded'));
      }
    }).catch((error: Error) => {
      this.showToast(error.message.length > 0 ? error.message : '下载失败');
    });
  }

  private handleDeleteMessage(messageId: string): void {
    try {
      this.viewModel.deleteMessage(messageId);
      this.syncExpertUi();
      this.showToast($r('app.string.expert_message_deleted'));
    } catch (error) {
      const message = error instanceof Error ? error.message : '删除失败';
      this.showToast(message);
    }
  }

  @Builder
  AnimatedConversationSidebar() {
    Column() {
      if (this.sidebarVisible) {
        ExpertConversationSidebar({
          conversations: this.conversations,
          activeConversationId: this.activeConversationId,
          refreshKey: this.refreshKey,
          onSelect: (id: string) => {
            try {
              this.viewModel.selectConversation(id);
              this.syncExpertUi();
            } catch (error) {
              const message = error instanceof Error ? error.message : '无法切换会话';
              this.showToast(message);
            }
          },
          onCreate: () => {
            this.viewModel.createConversation();
            this.syncExpertUi();
          },
          onDelete: (id: string) => {
            this.viewModel.deleteConversation(id);
            this.syncExpertUi();
          },
          onTogglePin: (id: string) => {
            this.viewModel.togglePinConversation(id);
            this.syncExpertUi();
          }
        })
      }
    }
    .width(this.sidebarVisible ? SIDEBAR_WIDTH : 0)
    .height('100%')
    .opacity(this.sidebarVisible ? 1 : 0)
    .borderRadius(WORKSPACE_PANEL_RADIUS)
    .clip(true)
    .backgroundColor($r('app.color.card_background'))
    .animation(SIDEBAR_ANIMATION)
  }

  build() {
    Column() {
      Row({ space: 4 }) {
        IconButton({
          icon: $r('sys.media.ohos_ic_public_arrow_left'),
          accessibilityLabel: $r('app.string.dialog_cancel'),
          action: () => {
            this.getUIContext().getRouter().back();
          }
        })

        IconButton({
          icon: this.sidebarVisible ?
            $r('sys.symbol.arrow_left_to_line') :
            $r('sys.symbol.arrow_right_to_line'),
          useSymbol: true,
          accessibilityLabel: $r('app.string.expert_chat_sidebar_toggle'),
          action: () => {
            animateTo(SIDEBAR_ANIMATION, () => {
              this.viewModel.toggleSidebar();
              this.syncExpertUi();
            });
          }
        })

        SettingsIconButton()

        Blank()
          .layoutWeight(1)
          .height(APP_NAV_BAR_HEIGHT)
          .gesture(
            PanGesture({ direction: PanDirection.Horizontal, distance: 1 })
              .onActionStart(() => {
                WindowChromeService.startMovingWindow();
              })
          )

        TitleButtonReserve()
      }
      .width('100%')
      .height(APP_NAV_BAR_HEIGHT)
      .padding({ left: 8, right: 0 })
      .alignItems(VerticalAlign.Center)
      .backgroundColor($r('app.color.page_background'))

      Row() {
        this.AnimatedConversationSidebar()

        if (this.sidebarVisible) {
          Blank()
            .width(WORKSPACE_PANEL_GAP)
            .height('100%')
        }

        Row() {
          ExpertChatPanel({
            messages: this.messages,
            experts: this.experts,
            isStreaming: this.isStreaming,
            webSearchEnabled: this.webSearchEnabled,
            refreshKey: this.refreshKey,
            streamRevision: this.streamRevision,
            streamTailLength: this.streamTailLength,
            inputDraftProp: this.inputDraft,
            onInputChange: (value: string) => {
              this.viewModel.setInputDraft(value);
            },
            onWebSearchToggle: (enabled: boolean) => {
              this.viewModel.setWebSearchEnabled(enabled);
              this.syncExpertUi();
            },
            onSend: (text: string): Promise<void> => {
              return this.handleSend(text);
            },
            onAbort: () => {
              this.viewModel.abortStream();
              this.syncExpertUi();
            },
            onError: (message: string) => {
              this.showToast(message);
            },
            onCopy: (content: string) => {
              this.handleCopyMessage(content);
            },
            onDownload: (content: string) => {
              this.handleDownloadMessage(content);
            },
            onDelete: (messageId: string) => {
              this.handleDeleteMessage(messageId);
            },
            onToggleStepDetail: (messageId: string) => {
              this.viewModel.toggleStepDetailExpanded(messageId);
              this.syncExpertUi();
            }
          })
        }
        .layoutWeight(1)
        .width('100%')
        .height('100%')
        .justifyContent(FlexAlign.Center)
        .alignItems(VerticalAlign.Top)
      }
      .layoutWeight(1)
      .width('100%')
      .alignItems(VerticalAlign.Top)
      .padding({
        left: WORKSPACE_OUTER_PADDING,
        right: WORKSPACE_OUTER_PADDING,
        bottom: WORKSPACE_OUTER_PADDING
      })
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.page_background'))
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
