import { useEffect, useState } from 'react'
import { SettingsPanel } from '@renderer/components/settings/SettingsModal'
import { useIPC } from '@renderer/hooks/useIPC'
import type { SettingsSection } from '@shared/types/settings'

export function SettingsWindowApp() {
  const ipc = useIPC()
  const [section, setSection] = useState<SettingsSection>('general')

  useEffect(() => {
    let cancelled = false

    async function loadContext() {
      const result = await ipc.getSettingsWindowContext()
      if (cancelled || !result.success || !result.data) return
      setSection(result.data.section)
    }

    void loadContext()
    return () => {
      cancelled = true
    }
  }, [ipc])

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-surface text-foreground">
      <SettingsPanel
        section={section}
        onSectionChange={setSection}
        standalone
      />
    </div>
  )
}
