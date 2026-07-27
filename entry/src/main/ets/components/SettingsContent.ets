import { hilog } from '@kit.PerformanceAnalysisKit';
import { common } from '@kit.AbilityKit';
import { AIProviderId, SettingsSection, ThemeMode } from '../model/AIConfigTypes';
import { ExpertProfile } from '../model/ExpertTypes';
import { ModelConfigEntry } from '../model/ModelConfigTypes';
import { TemplateLibraryItem } from '../model/TemplateTypes';
import { ShortcutBinding, getShortcutActionLabel } from '../model/ShortcutTypes';
import { SettingsViewModel, ModelSettingsView, ExpertSettingsView } from '../viewmodel/SettingsViewModel';
import { ModelConfigService } from '../service/ModelConfigService';
import { AppState } from '../viewmodel/AppState';
import { PAGE_BACKGROUND_COLOR } from '../common/shared/constants';
import { ExpertMarkdownView } from './ExpertMarkdownView';
import {
  LegalDocumentService,
  PRIVACY_POLICY_RAW_FILE,
  USER_AGREEMENT_RAW_FILE
} from '../service/LegalDocumentService';
const TAG: string = 'SettingsContent';
const DOMAIN: number = 0x0000;
const SETTINGS_ACTION_BUTTON_HEIGHT: number = 36;
const SETTINGS_COMPACT_BUTTON_HEIGHT: number = 32;
const SETTINGS_LIST_ACTION_BUTTON_HEIGHT: number = 28;

type AboutSettingsView = 'main' | 'privacy' | 'agreement';

/** 设置主体（供全页与系统弹窗复用） */
@Component
export struct SettingsContent {
  compact: boolean = false;
  @State activeSection: SettingsSection = 'model';
  @State providerSelectIndex: number = 0;
  @State providerOptions: SelectOption[] = [];
  @State providerId: AIProviderId = 'deepseek';
  @State baseUrl: string = '';
  @State modelId: string = '';
  @State apiKeyInput: string = '';
  @State hasStoredApiKey: boolean = false;
  @State webSearchProvider: string = 'bocha';
  @State webSearchResultCount: number = 5;
  @State webSearchApiKeyInput: string = '';
  @State hasStoredWebSearchApiKey: boolean = false;
  @State themeMode: ThemeMode = 'system';
  @State isSaving: boolean = false;
  @State isTesting: boolean = false;
  @State isSavingWebSearch: boolean = false;
  @State isTestingWebSearch: boolean = false;
  @State isSavingShortcuts: boolean = false;
  @State experts: ExpertProfile[] = [];
  @State expertFormName: string = '';
  @State expertFormPrompt: string = '';
  @State editingExpertId: string = '';
  @State templates: TemplateLibraryItem[] = [];
  @State shortcutBindings: ShortcutBinding[] = [];
  @State appVersion: string = AppState.getInstance().appVersion;
  @State modelView: ModelSettingsView = 'list';
  @State expertView: ExpertSettingsView = 'list';
  @State modelEntries: ModelConfigEntry[] = [];
  @State editingModelId: string = '';
  @State modelFormName: string = '';
  @State modelFormTemplate: AIProviderId = 'deepseek';
  @State modelFormModelId: string = '';
  @State modelFormBaseUrl: string = '';
  @State modelFormApiKey: string = '';
  @State modelFormEnabled: boolean = true;
  @State modelFormProviderIndex: number = 0;
  @State isSavingModel: boolean = false;
  @State isTestingModel: boolean = false;
  @State aboutView: AboutSettingsView = 'main';
  @State legalDocumentContent: string = '';
  @State legalDocumentTitle: ResourceStr = '';

  private viewModel: SettingsViewModel = SettingsViewModel.getInstance();

  aboutToAppear(): void {
    this.reloadSettings();
  }

  private reloadSettings(): void {
    this.viewModel.loadAll().then(() => {
      this.syncFromViewModel();
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'load settings failed: %{public}s', error.message);
    });
  }

  private syncFromViewModel(): void {
    this.activeSection = this.viewModel.activeSection;
    this.providerSelectIndex = this.viewModel.providerSelectIndex;
    this.providerOptions = this.viewModel.providerOptions;
    this.providerId = this.viewModel.aiConfig.providerId;
    this.baseUrl = this.viewModel.aiConfig.baseUrl;
    this.modelId = this.viewModel.aiConfig.modelId;
    if (this.viewModel.apiKeyInput.length > 0 || this.apiKeyInput.length === 0) {
      this.apiKeyInput = this.viewModel.apiKeyInput;
    }
    this.hasStoredApiKey = this.viewModel.hasStoredApiKey;
    this.webSearchProvider = this.viewModel.webSearchProvider;
    this.webSearchResultCount = this.viewModel.webSearchResultCount;
    if (this.viewModel.webSearchApiKeyInput.length > 0 || this.webSearchApiKeyInput.length === 0) {
      this.webSearchApiKeyInput = this.viewModel.webSearchApiKeyInput;
    }
    this.hasStoredWebSearchApiKey = this.viewModel.hasStoredWebSearchApiKey;
    this.themeMode = this.viewModel.userPreferences.theme;
    this.experts = this.viewModel.experts.slice();
    this.expertFormName = this.viewModel.expertFormName;
    this.expertFormPrompt = this.viewModel.expertFormPrompt;
    this.editingExpertId = this.viewModel.editingExpertId;
    this.templates = this.viewModel.templates.slice();
    this.shortcutBindings = this.viewModel.shortcutMap.bindings.slice();
    this.modelView = this.viewModel.modelView;
    this.expertView = this.viewModel.expertView;
    this.modelEntries = this.viewModel.modelEntries.slice();
    this.editingModelId = this.viewModel.editingModelId;
    this.modelFormName = this.viewModel.modelFormName;
    this.modelFormTemplate = this.viewModel.modelFormTemplate;
    this.modelFormModelId = this.viewModel.modelFormModelId;
    this.modelFormBaseUrl = this.viewModel.modelFormBaseUrl;
    if (this.viewModel.modelFormApiKey.length > 0 || this.modelFormApiKey.length === 0) {
      this.modelFormApiKey = this.viewModel.modelFormApiKey;
    }
    this.modelFormEnabled = this.viewModel.modelFormEnabled;
    this.modelFormProviderIndex = this.viewModel.modelFormProviderIndex;
  }

  private pushToViewModel(): void {
    this.viewModel.activeSection = this.activeSection;
    this.viewModel.providerSelectIndex = this.providerSelectIndex;
    this.viewModel.aiConfig.providerId = this.providerId;
    this.viewModel.aiConfig.baseUrl = this.baseUrl;
    this.viewModel.aiConfig.modelId = this.modelId;
    this.viewModel.apiKeyInput = this.apiKeyInput;
    this.viewModel.webSearchProvider = this.webSearchProvider === 'metaso' ? 'metaso' : 'bocha';
    this.viewModel.webSearchResultCount = this.webSearchResultCount;
    this.viewModel.webSearchApiKeyInput = this.webSearchApiKeyInput;
    this.viewModel.userPreferences.theme = this.themeMode;
    this.viewModel.expertFormName = this.expertFormName;
    this.viewModel.expertFormPrompt = this.expertFormPrompt;
    this.viewModel.editingExpertId = this.editingExpertId;
  }

  private resetAboutViewIfNeeded(section: SettingsSection): void {
    if (section !== 'about') {
      this.aboutView = 'main';
      this.legalDocumentContent = '';
    }
  }

  private openLegalDocument(view: AboutSettingsView): void {
    if (view !== 'privacy' && view !== 'agreement') {
      return;
    }
    const context = this.getUIContext().getHostContext() as common.UIAbilityContext;
    const fileName = view === 'privacy' ? PRIVACY_POLICY_RAW_FILE : USER_AGREEMENT_RAW_FILE;
    const title = view === 'privacy' ?
      $r('app.string.settings_legal_privacy_title') : $r('app.string.settings_legal_agreement_title');
    LegalDocumentService.loadRawText(context, fileName).then((text: string) => {
      this.legalDocumentTitle = title;
      this.legalDocumentContent = text;
      this.aboutView = view;
    }).catch((error: Error) => {
      hilog.error(DOMAIN, TAG, 'openLegalDocument failed: %{public}s', error.message);
      this.showToast('无法加载文档');
    });
  }

  private showToast(message: ResourceStr): void {
    try {
      this.getUIContext().getPromptAction().showToast({ message: message, duration: 2500 });
    } catch (error) {
      hilog.error(DOMAIN, TAG, 'showToast failed');
    }
  }

  private handleSave(): void {
    if (this.isSaving) {
      return;
    }
    this.pushToViewModel();
    this.isSaving = true;
    this.viewModel.saveModelOnly().then(() => {
      this.isSaving = false;
      this.syncFromViewModel();
      this.showToast('模型设置已保存');
    }).catch((error: Error) => {
      this.isSaving = false;
      this.showToast(error.message.length > 0 ? error.message : '保存失败');
    });
  }

  private handleTestConnection(): void {
    if (this.isTesting) {
      return;
    }
    this.pushToViewModel();
    this.isTesting = true;
    this.viewModel.testConnection().then((result) => {
      this.isTesting = false;
      this.showToast(result.message);
    }).catch((error: Error) => {
      this.isTesting = false;
      this.showToast(error.message.length > 0 ? error.message : '测试失败');
    });
  }

  private handleTestWebSearchConnection(): void {
    if (this.isTestingWebSearch) {
      return;
    }
    this.pushToViewModel();
    this.isTestingWebSearch = true;
    this.viewModel.testWebSearchConnection().then((result) => {
      this.isTestingWebSearch = false;
      this.showToast(result.message);
    }).catch((error: Error) => {
      this.isTestingWebSearch = false;
      this.showToast(error.message.length > 0 ? error.message : '测试失败');
    });
  }

  private handleSaveWebSearch(): void {
    if (this.isSavingWebSearch) {
      return;
    }
    this.pushToViewModel();
    this.isSavingWebSearch = true;
    this.viewModel.saveWebSearchOnly().then(() => {
      this.isSavingWebSearch = false;
      this.syncFromViewModel();
      this.showToast('联网搜索设置已保存');
    }).catch((error: Error) => {
      this.isSavingWebSearch = false;
      this.showToast(error.message.length > 0 ? error.message : '保存失败');
    });
  }

  private handleSaveShortcuts(): void {
    if (this.isSavingShortcuts) {
      return;
    }
    this.pushToViewModel();
    this.isSavingShortcuts = true;
    this.viewModel.saveShortcutsOnly().then(() => {
      this.isSavingShortcuts = false;
      this.showToast('快捷键已保存');
    }).catch((error: Error) => {
      this.isSavingShortcuts = false;
      this.showToast(error.message.length > 0 ? error.message : '保存失败');
    });
  }

  private applyThemeSelection(mode: ThemeMode): void {
    this.themeMode = mode;
    this.viewModel.userPreferences.theme = mode;
    this.viewModel.applyTheme(this.getUIContext().getHostContext() as common.UIAbilityContext);
  }

  @Builder
  PrimaryCapsuleButton(label: ResourceStr, enabled: boolean, action: () => void) {
    Button(label)
      .type(ButtonType.Capsule)
      .height(SETTINGS_ACTION_BUTTON_HEIGHT)
      .padding({ left: 16, right: 16 })
      .fontSize(13)
      .backgroundColor($r('app.color.accent'))
      .fontColor(Color.White)
      .enabled(enabled)
      .onClick(() => {
        action();
      })
  }

  @Builder
  PrimaryCompactButton(label: ResourceStr, enabled: boolean, action: () => void) {
    Button(label)
      .type(ButtonType.Capsule)
      .height(SETTINGS_COMPACT_BUTTON_HEIGHT)
      .padding({ left: 14, right: 14 })
      .fontSize(12)
      .backgroundColor($r('app.color.accent'))
      .fontColor(Color.White)
      .enabled(enabled)
      .onClick(() => {
        action();
      })
  }

  @Builder
  SecondaryCapsuleButton(label: ResourceStr, enabled: boolean, action: () => void) {
    Button(label)
      .type(ButtonType.Capsule)
      .buttonStyle(ButtonStyleMode.NORMAL)
      .height(SETTINGS_ACTION_BUTTON_HEIGHT)
      .padding({ left: 16, right: 16 })
      .fontSize(13)
      .fontColor($r('app.color.accent'))
      .enabled(enabled)
      .onClick(() => {
        action();
      })
  }

  @Builder
  SecondaryListButton(label: ResourceStr, enabled: boolean, action: () => void) {
    Button(label)
      .type(ButtonType.Capsule)
      .buttonStyle(ButtonStyleMode.NORMAL)
      .height(SETTINGS_LIST_ACTION_BUTTON_HEIGHT)
      .padding({ left: 12, right: 12 })
      .fontSize(11)
      .fontColor($r('app.color.accent'))
      .enabled(enabled)
      .onClick(() => {
        action();
      })
  }

  @Builder
  SecondaryPageHeader(title: ResourceStr, onBack: () => void) {
    Column({ space: 8 }) {
      Button($r('app.string.settings_model_back'))
        .type(ButtonType.Normal)
        .buttonStyle(ButtonStyleMode.NORMAL)
        .borderRadius(8)
        .height(SETTINGS_COMPACT_BUTTON_HEIGHT)
        .padding({ left: 12, right: 12 })
        .fontSize(13)
        .fontColor($r('app.color.accent'))
        .onClick(() => {
          onBack();
        })
      Text(title)
        .fontSize(18)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  SectionTab(label: ResourceStr, section: SettingsSection) {
    Button(label)
      .type(ButtonType.Normal)
      .fontSize(13)
      .height(36)
      .padding({ left: 14, right: 14 })
      .backgroundColor(this.activeSection === section ? $r('app.color.accent') : Color.Transparent)
      .fontColor(this.activeSection === section ? Color.White : $r('app.color.primary_text'))
      .onClick(() => {
        this.activeSection = section;
        this.viewModel.activeSection = section;
        this.resetAboutViewIfNeeded(section);
      })
  }

  @Builder
  SectionMenuItem(label: ResourceStr, section: SettingsSection) {
    Button({ type: ButtonType.Normal }) {
      Text(label)
        .fontSize(13)
        .fontColor(this.activeSection === section ? $r('app.color.accent') : $r('app.color.primary_text'))
        .fontWeight(this.activeSection === section ? FontWeight.Medium : FontWeight.Normal)
        .width('100%')
        .textAlign(TextAlign.Start)
    }
    .width('100%')
    .height(40)
    .padding({ left: 12, right: 12 })
    .backgroundColor(this.activeSection === section ? Color.White : Color.Transparent)
    .borderRadius(8)
    .onClick(() => {
      this.activeSection = section;
      this.viewModel.activeSection = section;
      this.resetAboutViewIfNeeded(section);
    })
  }

  @Builder
  AboutLegalLink(label: ResourceStr, view: AboutSettingsView) {
    Text(label)
      .fontSize(13)
      .fontColor($r('app.color.accent'))
      .decoration({ type: TextDecorationType.Underline })
      .onClick(() => {
        this.openLegalDocument(view);
      })
  }

  @Builder
  LegalDocumentPanel() {
    Column({ space: 12 }) {
      this.SecondaryPageHeader(this.legalDocumentTitle, () => {
        this.aboutView = 'main';
        this.legalDocumentContent = '';
      })
      Scroll() {
        Column() {
          ExpertMarkdownView({ content: this.legalDocumentContent })
            .width('100%')
        }
        .width('100%')
        .alignItems(HorizontalAlign.Start)
        .padding({ bottom: 24 })
      }
      .layoutWeight(1)
      .width('100%')
      .constraintSize({ minHeight: 0 })
      .align(Alignment.Top)
      .scrollBar(BarState.Auto)
    }
    .width('100%')
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ActiveSectionPanel() {
    if (this.activeSection === 'general') {
      this.GeneralPanel()
    } else if (this.activeSection === 'model') {
      this.ModelPanel()
    } else if (this.activeSection === 'experts') {
      this.ExpertsPanel()
    } else if (this.activeSection === 'templates') {
      this.TemplatesPanel()
    } else if (this.activeSection === 'webSearch') {
      this.WebSearchPanel()
    } else {
      this.AboutPanel()
    }
  }

  @Builder
  CompactDialogLayout() {
    Row() {
      Column({ space: 2 }) {
        this.SectionMenuItem($r('app.string.settings_tab_general'), 'general')
        this.SectionMenuItem($r('app.string.settings_tab_model'), 'model')
        this.SectionMenuItem($r('app.string.settings_tab_experts'), 'experts')
        this.SectionMenuItem($r('app.string.settings_tab_templates'), 'templates')
        this.SectionMenuItem($r('app.string.settings_tab_web_search'), 'webSearch')
        this.SectionMenuItem($r('app.string.settings_tab_about'), 'about')
      }
      .width(128)
      .height('100%')
      .padding(8)
      .backgroundColor(PAGE_BACKGROUND_COLOR)
      .borderRadius(12)

      Column() {
        if (this.activeSection === 'about' && this.aboutView !== 'main') {
          this.LegalDocumentPanel()
        } else if (this.activeSection === 'experts' && this.expertView === 'edit') {
          this.ExpertEditorPanel()
        } else {
          Scroll() {
            Column() {
              this.ActiveSectionPanel()
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
          }
          .width('100%')
          .height('100%')
          .align(Alignment.Top)
          .scrollBar(BarState.Auto)
        }
      }
      .layoutWeight(1)
      .width('100%')
      .height('100%')
      .alignItems(HorizontalAlign.Start)
      .backgroundColor($r('app.color.card_background'))
      .borderRadius(12)
      .padding(16)
      .shadow({
        radius: 12,
        color: '#06000000',
        offsetX: 0,
        offsetY: 2
      })
    }
    .width('100%')
    .height('100%')
  }

  @Builder
  ThemeOption(label: ResourceStr, mode: ThemeMode) {
    Button(label)
      .type(ButtonType.Capsule)
      .fontSize(12)
      .height(32)
      .layoutWeight(1)
      .backgroundColor(this.themeMode === mode ? $r('app.color.accent') : $r('app.color.card_background'))
      .fontColor(this.themeMode === mode ? Color.White : $r('app.color.primary_text'))
      .onClick(() => {
        this.applyThemeSelection(mode);
      })
  }

  @Builder
  ShortcutsSection() {
    Column({ space: 10 }) {
      Text($r('app.string.settings_shortcuts_title'))
        .fontSize(18)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      Text($r('app.string.settings_shortcuts_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)

      ForEach(this.shortcutBindings, (binding: ShortcutBinding, index: number) => {
        Row({ space: 8 }) {
          Text(getShortcutActionLabel(binding.actionId))
            .fontSize(12)
            .fontColor($r('app.color.primary_text'))
            .width(120)
          TextInput({ text: binding.label })
            .layoutWeight(1)
            .onChange((value: string) => {
              this.viewModel.updateShortcutLabel(index, value);
              this.shortcutBindings[index].label = value;
            })
        }
        .width('100%')
      }, (binding: ShortcutBinding, index: number) => `${binding.actionId}-${index}`)

      this.PrimaryCapsuleButton(
        this.isSavingShortcuts ? $r('app.string.settings_saving') : $r('app.string.settings_save_shortcuts'),
        !this.isSavingShortcuts,
        () => {
          this.handleSaveShortcuts();
        })
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  GeneralPanel() {
    Column({ space: 16 }) {
      this.ShortcutsSection()
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  private handleSaveModelForm(): void {
    if (this.isSavingModel) {
      return;
    }
    this.pushModelFormToViewModel();
    this.isSavingModel = true;
    this.viewModel.saveModelForm().then(() => {
      this.isSavingModel = false;
      this.syncFromViewModel();
      this.showToast($r('app.string.settings_model_saved'));
    }).catch((error: Error) => {
      this.isSavingModel = false;
      this.showToast(error.message.length > 0 ? error.message : '保存失败');
    });
  }

  private handleTestModelForm(): void {
    if (this.isTestingModel) {
      return;
    }
    this.pushModelFormToViewModel();
    this.isTestingModel = true;
    this.viewModel.testModelFormConnection().then((result) => {
      this.isTestingModel = false;
      this.showToast(result.message);
    }).catch((error: Error) => {
      this.isTestingModel = false;
      this.showToast(error.message.length > 0 ? error.message : '测试失败');
    });
  }

  private handleDeleteModel(modelId: string): void {
    if (this.isSavingModel) {
      return;
    }
    this.isSavingModel = true;
    this.viewModel.deleteModel(modelId).then(() => {
      this.isSavingModel = false;
      this.syncFromViewModel();
      this.showToast($r('app.string.settings_model_deleted'));
    }).catch((error: Error) => {
      this.isSavingModel = false;
      this.showToast(error.message.length > 0 ? error.message : '删除失败');
    });
  }

  private pushModelFormToViewModel(): void {
    this.viewModel.modelFormName = this.modelFormName;
    this.viewModel.modelFormTemplate = this.modelFormTemplate;
    this.viewModel.modelFormModelId = this.modelFormModelId;
    this.viewModel.modelFormBaseUrl = this.modelFormBaseUrl;
    this.viewModel.modelFormApiKey = this.modelFormApiKey;
    this.viewModel.modelFormEnabled = this.modelFormEnabled;
    this.viewModel.modelFormProviderIndex = this.modelFormProviderIndex;
    this.viewModel.editingModelId = this.editingModelId;
  }

  private beginEditModel(modelId: string): void {
    this.viewModel.beginEditModel(modelId).then(() => {
      this.syncFromViewModel();
    }).catch((error: Error) => {
      this.showToast(error.message.length > 0 ? error.message : '加载模型失败');
    });
  }

  @Builder
  ModelListItem(entry: ModelConfigEntry) {
    Column({ space: 8 }) {
      Row({ space: 8 }) {
        Column({ space: 4 }) {
          Row({ space: 6 }) {
            Text(entry.name.length > 0 ? entry.name : entry.modelId)
              .fontSize(14)
              .fontWeight(FontWeight.Medium)
              .fontColor($r('app.color.primary_text'))
              .maxLines(1)
              .textOverflow({ overflow: TextOverflow.Ellipsis })
            Text(ModelConfigService.getTemplateLabel(entry.template))
              .fontSize(10)
              .fontColor($r('app.color.secondary_text'))
              .padding({ left: 6, right: 6, top: 2, bottom: 2 })
              .backgroundColor($r('app.color.page_background'))
              .borderRadius(8)
            if (this.viewModel.isModelConfigured(entry.id)) {
              Text($r('app.string.settings_model_configured'))
                .fontSize(10)
                .fontColor('#2E7D32')
            }
          }
          .width('100%')
          Text(entry.modelId)
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .fontFamily('monospace')
            .maxLines(1)
            .textOverflow({ overflow: TextOverflow.Ellipsis })
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        this.SecondaryListButton($r('app.string.settings_model_edit'), true, () => {
          this.beginEditModel(entry.id);
        })
        Button($r('app.string.settings_model_delete'))
          .type(ButtonType.Capsule)
          .height(28)
          .fontSize(11)
          .backgroundColor('#FFEBEE')
          .fontColor('#C62828')
          .onClick(() => {
            this.handleDeleteModel(entry.id);
          })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)
    }
    .width('100%')
    .padding(14)
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
  }

  @Builder
  ModelListPanel() {
    Column({ space: 14 }) {
      Row() {
        Column({ space: 4 }) {
          Text($r('app.string.settings_model_title'))
            .fontSize(18)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
          Text($r('app.string.settings_model_hint'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        this.PrimaryCompactButton($r('app.string.settings_model_add'), true, () => {
          this.viewModel.beginNewModel();
          this.syncFromViewModel();
        })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)

      if (this.modelEntries.length === 0) {
        Text($r('app.string.settings_model_empty'))
          .fontSize(13)
          .fontColor($r('app.color.secondary_text'))
      } else {
        Column({ space: 10 }) {
          ForEach(this.modelEntries, (entry: ModelConfigEntry) => {
            this.ModelListItem(entry)
          }, (entry: ModelConfigEntry) => entry.id)
        }
        .width('100%')
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ModelEditorPanel() {
    Column({ space: 14 }) {
      this.SecondaryPageHeader(
        this.editingModelId.length > 0 ?
          $r('app.string.settings_model_edit_title') : $r('app.string.settings_model_add_title'),
        () => {
          this.viewModel.backToModelList();
          this.syncFromViewModel();
        })

      Text($r('app.string.settings_model_form_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)

      Column({ space: 12 }) {
        Text($r('app.string.settings_model_name_label'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        TextInput({ text: this.modelFormName, placeholder: $r('app.string.settings_model_name_placeholder') })
          .width('100%')
          .onChange((value: string) => {
            this.modelFormName = value;
          })

        Text($r('app.string.settings_provider_label'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        Select(this.providerOptions)
          .selected(this.modelFormProviderIndex)
          .value(this.providerOptions.length > this.modelFormProviderIndex ?
            this.providerOptions[this.modelFormProviderIndex].value : '')
          .width('100%')
          .onSelect((index: number) => {
            this.modelFormProviderIndex = index;
            this.viewModel.onModelProviderSelected(index);
            this.modelFormTemplate = this.viewModel.modelFormTemplate;
            this.modelFormBaseUrl = this.viewModel.modelFormBaseUrl;
            this.modelFormModelId = this.viewModel.modelFormModelId;
          })

        Text($r('app.string.settings_model_id_label'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        TextInput({ text: this.modelFormModelId, placeholder: 'deepseek-chat' })
          .width('100%')
          .onChange((value: string) => {
            this.modelFormModelId = value;
          })

        Text($r('app.string.settings_base_url_label'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        TextInput({ text: this.modelFormBaseUrl, placeholder: 'https://api.example.com/v1' })
          .width('100%')
          .onChange((value: string) => {
            this.modelFormBaseUrl = value;
          })

        Text($r('app.string.settings_api_key_label'))
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        TextInput({
          text: this.modelFormApiKey,
          placeholder: $r('app.string.settings_api_key_saved_placeholder')
        })
          .width('100%')
          .type(InputType.Password)
          .showPasswordIcon(false)
          .onChange((value: string) => {
            this.modelFormApiKey = value;
          })

        Row({ space: 8 }) {
          Toggle({ type: ToggleType.Checkbox, isOn: this.modelFormEnabled })
            .onChange((value: boolean) => {
              this.modelFormEnabled = value;
            })
          Text($r('app.string.settings_model_enabled'))
            .fontSize(13)
            .fontColor($r('app.color.primary_text'))
        }

        Row({ space: 12 }) {
          this.PrimaryCapsuleButton(
            this.isSavingModel ? $r('app.string.settings_saving') : $r('app.string.settings_save'),
            !this.isSavingModel,
            () => {
              this.handleSaveModelForm();
            })
          this.SecondaryCapsuleButton(
            this.isTestingModel ? $r('app.string.settings_testing') : $r('app.string.settings_test_connection'),
            !this.isTestingModel,
            () => {
              this.handleTestModelForm();
            })
        }
        .width('100%')
        .justifyContent(FlexAlign.Start)
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
      .padding(16)
      .backgroundColor($r('app.color.card_background'))
      .borderRadius(12)
      .border({ width: 1, color: $r('app.color.divider') })
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ModelPanel() {
    if (this.modelView === 'edit') {
      this.ModelEditorPanel()
    } else {
      this.ModelListPanel()
    }
  }

  @Builder
  WebSearchPanel() {
    Column({ space: 14 }) {
      Text($r('app.string.settings_web_search_title'))
        .fontSize(18)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)

      Text($r('app.string.settings_web_search_provider'))
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      Row({ space: 8 }) {
        Button($r('app.string.settings_web_search_bocha'))
          .type(ButtonType.Capsule)
          .fontSize(12)
          .height(SETTINGS_COMPACT_BUTTON_HEIGHT)
          .padding({ left: 14, right: 14 })
          .backgroundColor(this.webSearchProvider === 'bocha' ?
            $r('app.color.accent') : $r('app.color.page_background'))
          .fontColor(this.webSearchProvider === 'bocha' ?
            Color.White : $r('app.color.accent'))
          .onClick(() => {
            this.webSearchProvider = 'bocha';
          })
        Button($r('app.string.settings_web_search_metaso'))
          .type(ButtonType.Capsule)
          .fontSize(12)
          .height(SETTINGS_COMPACT_BUTTON_HEIGHT)
          .padding({ left: 14, right: 14 })
          .backgroundColor(this.webSearchProvider === 'metaso' ?
            $r('app.color.accent') : $r('app.color.page_background'))
          .fontColor(this.webSearchProvider === 'metaso' ?
            Color.White : $r('app.color.accent'))
          .onClick(() => {
            this.webSearchProvider = 'metaso';
          })
      }
      .width('100%')
      .justifyContent(FlexAlign.Start)

      Text($r('app.string.settings_web_search_count'))
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      TextInput({ text: `${this.webSearchResultCount}`, placeholder: '5' })
        .width('100%')
        .type(InputType.Number)
        .onChange((value: string) => {
          const parsed = Number.parseInt(value);
          if (!Number.isNaN(parsed) && parsed > 0) {
            this.webSearchResultCount = parsed;
          }
        })

      Text($r('app.string.settings_web_search_api_key'))
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      TextInput({
        text: this.webSearchApiKeyInput,
        placeholder: this.hasStoredWebSearchApiKey ?
          $r('app.string.settings_api_key_saved_placeholder') : 'API Key'
      })
        .width('100%')
        .type(InputType.Password)
        .showPasswordIcon(false)
        .onChange((value: string) => {
          this.webSearchApiKeyInput = value;
        })

      Text($r('app.string.settings_web_search_hint'))
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)

      Row({ space: 12 }) {
        this.SecondaryCapsuleButton(
          this.isTestingWebSearch ? $r('app.string.settings_testing') :
            $r('app.string.settings_web_search_test'),
          !this.isTestingWebSearch,
          () => {
            this.handleTestWebSearchConnection();
          })
        this.PrimaryCapsuleButton(
          this.isSavingWebSearch ? $r('app.string.settings_saving') : $r('app.string.settings_save'),
          !this.isSavingWebSearch,
          () => {
            this.handleSaveWebSearch();
          })
      }
      .width('100%')
      .justifyContent(FlexAlign.Start)
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  private handleSaveExpertForm(): void {
    if (this.isSaving) {
      return;
    }
    this.pushToViewModel();
    this.isSaving = true;
    this.viewModel.saveExpertForm().then(() => {
      this.isSaving = false;
      this.syncFromViewModel();
      this.showToast('专家配置已保存');
    }).catch((error: Error) => {
      this.isSaving = false;
      this.showToast(error.message.length > 0 ? error.message : '保存失败');
    });
  }

  private handleDeleteExpert(expertId: string): void {
    if (this.isSaving) {
      return;
    }
    this.isSaving = true;
    this.viewModel.deleteExpert(expertId).then(() => {
      this.isSaving = false;
      this.syncFromViewModel();
      this.showToast('已删除专家');
    }).catch((error: Error) => {
      this.isSaving = false;
      this.showToast(error.message.length > 0 ? error.message : '删除失败');
    });
  }

  @Builder
  ExpertListItem(expert: ExpertProfile) {
    Column({ space: 8 }) {
      Row({ space: 8 }) {
        Text(expert.name)
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .layoutWeight(1)
        this.SecondaryListButton($r('app.string.settings_expert_edit'), true, () => {
          this.viewModel.beginEditExpert(expert.id);
          this.syncFromViewModel();
        })
        Button($r('app.string.settings_expert_delete'))
          .type(ButtonType.Capsule)
          .height(28)
          .fontSize(11)
          .backgroundColor('#FFEBEE')
          .fontColor('#C62828')
          .onClick(() => {
            this.handleDeleteExpert(expert.id);
          })
      }
      .width('100%')

      Text(expert.prompt)
        .fontSize(12)
        .fontColor($r('app.color.secondary_text'))
        .width('100%')
        .maxLines(3)
        .textOverflow({ overflow: TextOverflow.Ellipsis })
    }
    .width('100%')
    .padding(12)
    .backgroundColor($r('app.color.card_background'))
    .borderRadius(12)
    .border({ width: 1, color: $r('app.color.divider') })
  }

  @Builder
  ExpertListPanel() {
    Column({ space: 14 }) {
      Row() {
        Column({ space: 4 }) {
          Text($r('app.string.settings_expert_title'))
            .fontSize(18)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
          Text($r('app.string.settings_expert_hint'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        this.PrimaryCompactButton($r('app.string.settings_expert_add_title'), true, () => {
          this.viewModel.beginNewExpert();
          this.syncFromViewModel();
        })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)

      if (this.experts.length === 0) {
        Text($r('app.string.settings_expert_list_empty'))
          .fontSize(13)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
      } else {
        Column({ space: 10 }) {
          ForEach(this.experts, (expert: ExpertProfile) => {
            this.ExpertListItem(expert)
          }, (expert: ExpertProfile) => expert.id)
        }
        .width('100%')
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ExpertEditorPanel() {
    Column({ space: 12 }) {
      this.SecondaryPageHeader(
        this.editingExpertId.length > 0 ?
          $r('app.string.settings_expert_edit_title') : $r('app.string.settings_expert_add_title'),
        () => {
          this.viewModel.backToExpertList();
          this.syncFromViewModel();
        })

      Text($r('app.string.settings_expert_name_label'))
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      TextInput({ text: this.expertFormName, placeholder: $r('app.string.settings_expert_name_placeholder') })
        .width('100%')
        .onChange((value: string) => {
          this.expertFormName = value;
        })

      Text($r('app.string.settings_expert_prompt_label'))
        .fontSize(14)
        .fontWeight(FontWeight.Medium)
        .fontColor($r('app.color.primary_text'))
        .width('100%')
        .textAlign(TextAlign.Start)
      TextArea({ text: this.expertFormPrompt, placeholder: $r('app.string.settings_expert_prompt_placeholder') })
        .width('100%')
        .layoutWeight(1)
        .onChange((value: string) => {
          this.expertFormPrompt = value;
        })

      this.PrimaryCapsuleButton(
        this.isSaving ? $r('app.string.settings_saving') : $r('app.string.settings_expert_save'),
        !this.isSaving,
        () => {
          this.handleSaveExpertForm();
        })
    }
    .width('100%')
    .layoutWeight(1)
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  ExpertsPanel() {
    if (this.expertView === 'edit') {
      this.ExpertEditorPanel()
    } else {
      this.ExpertListPanel()
    }
  }

  @Builder
  TemplatesPanel() {
    Column({ space: 14 }) {
      Row() {
        Column({ space: 4 }) {
          Text($r('app.string.settings_template_title'))
            .fontSize(18)
            .fontWeight(FontWeight.Medium)
            .fontColor($r('app.color.primary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
          Text($r('app.string.settings_template_hint'))
            .fontSize(12)
            .fontColor($r('app.color.secondary_text'))
            .width('100%')
            .textAlign(TextAlign.Start)
        }
        .alignItems(HorizontalAlign.Start)
        .layoutWeight(1)

        this.PrimaryCompactButton($r('app.string.settings_template_add'), !this.isSaving, () => {
          this.isSaving = true;
          this.viewModel.addTemplateFromPicker().then((added: boolean) => {
            this.isSaving = false;
            if (added) {
              this.syncFromViewModel();
              this.showToast('模板已添加');
            }
          }).catch((error: Error) => {
            this.isSaving = false;
            this.showToast(error.message.length > 0 ? error.message : '添加失败');
          });
        })
      }
      .width('100%')
      .alignItems(VerticalAlign.Top)

      if (this.templates.length === 0) {
        Text($r('app.string.settings_template_empty'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
      } else {
        Column({ space: 10 }) {
          ForEach(this.templates, (template: TemplateLibraryItem) => {
            Column({ space: 6 }) {
              Row({ space: 8 }) {
                Text(template.name)
                  .fontSize(14)
                  .fontWeight(FontWeight.Medium)
                  .fontColor($r('app.color.primary_text'))
                  .layoutWeight(1)
                Button($r('app.string.settings_template_delete'))
                  .type(ButtonType.Capsule)
                  .height(28)
                  .fontSize(11)
                  .backgroundColor('#FFEBEE')
                  .fontColor('#C62828')
                  .onClick(() => {
                    this.isSaving = true;
                    this.viewModel.removeTemplate(template.id).then(() => {
                      this.isSaving = false;
                      this.syncFromViewModel();
                      this.showToast('已删除模板');
                    }).catch((error: Error) => {
                      this.isSaving = false;
                      this.showToast(error.message.length > 0 ? error.message : '删除失败');
                    });
                  })
              }
              .width('100%')
              if (template.description.length > 0) {
                Text(template.description)
                  .fontSize(12)
                  .fontColor($r('app.color.secondary_text'))
                  .width('100%')
              }
              Text(template.styleSummary)
                .fontSize(11)
                .fontColor($r('app.color.secondary_text'))
                .width('100%')
                .maxLines(2)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
            }
            .width('100%')
            .padding(12)
            .backgroundColor($r('app.color.card_background'))
            .borderRadius(12)
            .border({ width: 1, color: $r('app.color.divider') })
          }, (template: TemplateLibraryItem) => template.id)
        }
        .width('100%')
      }
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  @Builder
  AboutContactRow(label: ResourceStr, value: ResourceStr, showDivider: boolean) {
    Column() {
      if (showDivider) {
        Divider()
          .color($r('app.color.divider'))
          .strokeWidth(1)
      }
      Row() {
        Text(label)
          .fontSize(14)
          .fontColor($r('app.color.secondary_text'))
        Blank()
        Text(value)
          .fontSize(14)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 12, bottom: 12 })
      .alignItems(VerticalAlign.Center)
    }
    .width('100%')
  }

  @Builder
  AboutPanel() {
    Column({ space: 24 }) {
      Column({ space: 4 }) {
        Text($r('app.string.settings_about_title'))
          .fontSize(16)
          .fontWeight(FontWeight.Medium)
          .fontColor($r('app.color.primary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
        Text($r('app.string.settings_about_subtitle'))
          .fontSize(12)
          .fontColor($r('app.color.secondary_text'))
          .width('100%')
          .textAlign(TextAlign.Start)
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)

      Column({ space: 16 }) {
        Row({ space: 12 }) {
          Image($r('app.media.abouticon'))
            .width(40)
            .height(40)
            .borderRadius(12)
            .objectFit(ImageFit.Cover)
            .interpolation(ImageInterpolation.High)
          Column({ space: 16 }) {
            Column({ space: 2 }) {
              Text($r('app.string.index_title'))
                .fontSize(14)
                .fontWeight(FontWeight.Medium)
                .fontColor($r('app.color.primary_text'))
              Text(`v${this.appVersion}`)
                .fontSize(12)
                .fontColor($r('app.color.secondary_text'))
                .fontFamily('monospace')
            }
            .alignItems(HorizontalAlign.Start)
            .width('100%')

            Text($r('app.string.settings_about_desc'))
              .fontSize(14)
              .fontColor($r('app.color.secondary_text'))
              .lineHeight(22)
              .width('100%')
              .textAlign(TextAlign.Start)
          }
          .layoutWeight(1)
          .alignItems(HorizontalAlign.Start)
        }
        .width('100%')
        .alignItems(VerticalAlign.Top)
      }
      .width('100%')
      .alignItems(HorizontalAlign.Start)
      .padding(16)
      .backgroundColor($r('app.color.card_background'))
      .borderRadius(12)
      .border({ width: 1, color: $r('app.color.divider') })

      Column() {
        this.AboutContactRow($r('app.string.settings_about_contact_creator'),
          $r('app.string.settings_about_contact_creator_value'), false)
        this.AboutContactRow($r('app.string.settings_about_contact_email'),
          $r('app.string.settings_about_contact_email_value'), true)
        this.AboutContactRow($r('app.string.settings_about_contact_wechat'),
          $r('app.string.settings_about_contact_wechat_value'), true)
      }
      .width('100%')
      .backgroundColor($r('app.color.card_background'))
      .borderRadius(12)
      .border({ width: 1, color: $r('app.color.divider') })
      .clip(true)

      Row({ space: 24 }) {
        this.AboutLegalLink($r('app.string.settings_about_privacy'), 'privacy')
        this.AboutLegalLink($r('app.string.settings_about_agreement'), 'agreement')
      }
      .width('100%')
      .padding({ top: 4 })
    }
    .width('100%')
    .alignItems(HorizontalAlign.Start)
  }

  build() {
    if (this.compact) {
      this.CompactDialogLayout()
    } else {
      Column() {
        Scroll() {
          Row({ space: 8 }) {
            this.SectionTab($r('app.string.settings_tab_general'), 'general')
            this.SectionTab($r('app.string.settings_tab_model'), 'model')
            this.SectionTab($r('app.string.settings_tab_experts'), 'experts')
            this.SectionTab($r('app.string.settings_tab_templates'), 'templates')
            this.SectionTab($r('app.string.settings_tab_web_search'), 'webSearch')
            this.SectionTab($r('app.string.settings_tab_about'), 'about')
          }
          .padding({ left: 16, right: 16, bottom: 8 })
        }
        .scrollable(ScrollDirection.Horizontal)
        .scrollBar(BarState.Off)
        .width('100%')

        if (this.activeSection === 'about' && this.aboutView !== 'main') {
          Column() {
            this.LegalDocumentPanel()
          }
          .width('100%')
          .layoutWeight(1)
          .padding({ left: 24, right: 24, top: 8, bottom: 24 })
        } else {
          Scroll() {
            Column() {
              this.ActiveSectionPanel()
            }
            .width('100%')
            .alignItems(HorizontalAlign.Start)
            .padding({ left: 24, right: 24, top: 8, bottom: 24 })
          }
          .layoutWeight(1)
          .width('100%')
          .align(Alignment.Top)
          .scrollBar(BarState.Auto)
        }
      }
      .width('100%')
      .height('100%')
      .alignItems(HorizontalAlign.Start)
    }
  }
}
