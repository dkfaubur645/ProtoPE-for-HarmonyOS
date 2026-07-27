import type { WebContents } from 'electron'
import { IPC_CHANNELS } from '@shared/ipc/channels'

/** Block window reload; route Cmd/Ctrl+R to preview-only refresh in renderer */
export function blockWebContentsReload(contents: WebContents): void {
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return
    if (!input.control && !input.meta) return

    const key = input.key.toLowerCase()
    if (key === 'r') {
      event.preventDefault()
      if (!contents.isDestroyed()) {
        contents.send(IPC_CHANNELS.MENU_ACTION, { action: 'refresh-preview' })
      }
    }
  })
}
