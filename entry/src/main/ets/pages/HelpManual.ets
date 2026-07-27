import { HelpManualSection, HELP_MANUAL_SECTIONS, searchHelpManualSections } from '../common/shared/helpManualData';
import { AppNavBar } from '../components/AppNavBar';
import { IconButton } from '../components/IconButton';
import { SettingsIconButton } from '../components/SettingsIconButton';

@Entry
@Component
struct HelpManual {
  @State searchQuery: string = '';
  @State activeSectionId: string = HELP_MANUAL_SECTIONS.length > 0 ? HELP_MANUAL_SECTIONS[0].id : '';
  @State filteredSections: HelpManualSection[] = HELP_MANUAL_SECTIONS;

  private refreshFiltered(): void {
    this.filteredSections = searchHelpManualSections(this.searchQuery);
    if (this.filteredSections.length > 0) {
      let found = false;
      for (let i = 0; i < this.filteredSections.length; i++) {
        if (this.filteredSections[i].id === this.activeSectionId) {
          found = true;
          break;
        }
      }
      if (!found) {
        this.activeSectionId = this.filteredSections[0].id;
      }
    }
  }

  private getActiveSection(): HelpManualSection | null {
    for (let i = 0; i < this.filteredSections.length; i++) {
      if (this.filteredSections[i].id === this.activeSectionId) {
        return this.filteredSections[i];
      }
    }
    return this.filteredSections.length > 0 ? this.filteredSections[0] : null;
  }

  @Builder
  NavLeading() {
    Row({ space: 12 }) {
      IconButton({
        icon: $r('sys.media.ohos_ic_public_arrow_left'),
        accessibilityLabel: $r('app.string.dialog_cancel'),
        action: () => {
          this.getUIContext().getRouter().back();
        }
      })
      Text($r('app.string.help_manual_title'))
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor($r('app.color.primary_text'))
    }
    .alignItems(VerticalAlign.Center)
  }

  @Builder
  NavTrailing() {
    SettingsIconButton()
  }

  build() {
    Column() {
      AppNavBar({
        leading: this.NavLeading,
        trailing: this.NavTrailing
      })

      TextInput({ text: this.searchQuery, placeholder: $r('app.string.help_manual_search_placeholder') })
        .width('100%')
        .margin({ left: 16, right: 16, top: 8, bottom: 8 })
        .onChange((value: string) => {
          this.searchQuery = value;
          this.refreshFiltered();
        })

      Row() {
        List({ space: 4 }) {
          ForEach(this.filteredSections, (section: HelpManualSection) => {
            ListItem() {
              Text(section.title)
                .fontSize(13)
                .fontColor(this.activeSectionId === section.id ?
                  $r('app.color.accent') : $r('app.color.primary_text'))
                .fontWeight(this.activeSectionId === section.id ? FontWeight.Medium : FontWeight.Normal)
                .width('100%')
                .padding({ left: 12, right: 8, top: 10, bottom: 10 })
                .backgroundColor(this.activeSectionId === section.id ?
                  $r('app.color.card_background') : Color.Transparent)
                .borderRadius(8)
                .onClick(() => {
                  this.activeSectionId = section.id;
                })
            }
          }, (section: HelpManualSection) => section.id)
        }
        .width(220)
        .height('100%')
        .padding({ left: 8, right: 4 })

        Divider().vertical(true).height('100%')

        Scroll() {
          Column({ space: 12 }) {
            if (this.getActiveSection() !== null) {
              Text(this.getActiveSection()!.title)
                .fontSize(18)
                .fontWeight(FontWeight.Bold)
                .fontColor($r('app.color.primary_text'))
                .width('100%')
              Text(this.getActiveSection()!.content)
                .fontSize(14)
                .fontColor($r('app.color.primary_text'))
                .lineHeight(22)
                .width('100%')
                .wordBreak(WordBreak.BREAK_WORD)
            } else {
              Text($r('app.string.help_manual_empty'))
                .fontSize(14)
                .fontColor($r('app.color.secondary_text'))
            }
          }
          .width('100%')
          .padding({ left: 16, right: 16, top: 8, bottom: 24 })
        }
        .layoutWeight(1)
        .height('100%')
      }
      .layoutWeight(1)
      .width('100%')
    }
    .width('100%')
    .height('100%')
    .backgroundColor($r('app.color.page_background'))
    .expandSafeArea([SafeAreaType.SYSTEM], [SafeAreaEdge.TOP, SafeAreaEdge.BOTTOM])
  }
}
