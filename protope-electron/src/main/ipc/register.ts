import { registerDemoHandlers } from './handlers/demo.handler'
import { registerWindowHandlers } from './handlers/window.handler'
import { registerDialogHandlers } from './handlers/dialog.handler'
import { registerFileHandlers } from './handlers/file.handler'
import { registerAIHandlers } from './handlers/ai.handler'
import { registerGenerationHandlers } from './handlers/generation.handler'
import { registerProjectHandlers } from './handlers/project.handler'
import { registerSystemHandlers } from './handlers/system.handler'
import { registerShortcutHandlers } from './handlers/shortcut.handler'
import { registerExpertHandlers } from './handlers/expert.handler'
import { registerPreferencesHandlers } from './handlers/preferences.handler'
import { registerPreviewServerHandlers } from './handlers/previewServer.handler'
import { registerWebSearchHandlers } from './handlers/webSearch.handler'
import { registerNotificationHandlers } from './handlers/notification.handler'
import { registerTemplateHandlers } from './handlers/template.handler'

export function registerAllHandlers(): void {
  registerDemoHandlers()
  registerWindowHandlers()
  registerDialogHandlers()
  registerFileHandlers()
  registerAIHandlers()
  registerGenerationHandlers()
  registerProjectHandlers()
  registerSystemHandlers()
  registerShortcutHandlers()
  registerExpertHandlers()
  registerPreferencesHandlers()
  registerPreviewServerHandlers()
  registerWebSearchHandlers()
  registerNotificationHandlers()
  registerTemplateHandlers()
}
