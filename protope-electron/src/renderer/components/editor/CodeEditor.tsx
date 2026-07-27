import { useCallback } from 'react'
import { useEditorStore } from '@renderer/stores/useEditorStore'
import { useEditor } from '@renderer/hooks/useEditor'
import { EditorTabs } from './EditorTabs'
import { CodeMirrorSurface } from './CodeMirrorSurface'
import { Button } from '@renderer/components/ui/Button'

export function CodeEditor() {
  const { tabs, activeTabId, updateTabContent, getActiveTab } = useEditorStore()
  const { saveActiveFile } = useEditor()
  const activeTab = getActiveTab()

  const handleChange = useCallback(
    (value: string) => {
      if (activeTabId) {
        updateTabContent(activeTabId, value)
      }
    },
    [activeTabId, updateTabContent]
  )

  if (tabs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center p-8">
        <div className="text-4xl mb-4 opacity-40">✦</div>
        <h3 className="text-sm font-medium text-foreground-muted mb-1">未打开文件</h3>
        <p className="text-xs text-foreground-subtle max-w-xs">
          AI 生成文件后会在此实时显示代码，也可在左侧文件树中打开编辑
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      <EditorTabs />
      <div className="flex items-center justify-between px-3 h-8 border-b border-border-subtle shrink-0">
        <span className="text-[10px] text-foreground-subtle font-mono truncate">
          {activeTab?.path}
        </span>
        <Button variant="ghost" size="sm" onClick={saveActiveFile}>
          保存 ⌘S
        </Button>
      </div>
      {activeTab ? (
        <CodeMirrorSurface tab={activeTab} onChange={handleChange} onSave={saveActiveFile} />
      ) : null}
    </div>
  )
}
