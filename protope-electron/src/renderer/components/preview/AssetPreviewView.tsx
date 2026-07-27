import { useMemo } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'
import { FileTypeIcon } from '@renderer/components/file-tree/FileTreeIcons'
import { getFileExtension } from '@shared/preview/previewFileKind'
import { DocxPreviewView } from './DocxPreviewView'
import { XlsxPreviewView } from './XlsxPreviewView'
import type { PreviewTab } from '@renderer/stores/usePreviewTabsStore'

interface AssetPreviewViewProps {
  tab: PreviewTab
}

export function AssetPreviewView({ tab }: AssetPreviewViewProps) {
  const ipc = useIPC()
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const { info } = usePreviewServer(rootPath)

  const fileUrl = useMemo(() => {
    if (!info || !rootPath) return null
    return buildPreviewPageUrl(info.baseUrl, rootPath, tab.path)
  }, [info, rootPath, tab.path])

  const extension = getFileExtension(tab.path)

  const handleOpenExternal = () => {
    void ipc.openPath(tab.path)
  }

  if (tab.kind === 'docx') {
    return <DocxPreviewView filePath={tab.path} />
  }

  if (tab.kind === 'xlsx') {
    return <XlsxPreviewView filePath={tab.path} />
  }

  if (tab.kind === 'image' || tab.kind === 'video' || tab.kind === 'pdf') {
    if (!fileUrl) {
      return (
        <div className="flex items-center justify-center h-full">
          <span className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      )
    }
  }

  if (tab.kind === 'image') {
    return (
      <div className="h-full overflow-auto flex items-center justify-center p-4 bg-surface-elevated/40">
        <img
          src={fileUrl!}
          alt={tab.name}
          className="max-w-full max-h-full object-contain rounded-md shadow-soft"
        />
      </div>
    )
  }

  if (tab.kind === 'video') {
    return (
      <div className="h-full flex items-center justify-center p-4 bg-black/90">
        <video src={fileUrl!} controls className="max-w-full max-h-full rounded-md" playsInline />
      </div>
    )
  }

  if (tab.kind === 'pdf') {
    return (
      <iframe title={tab.name} src={fileUrl!} className="w-full h-full border-0 bg-surface" />
    )
  }

  return (
    <div className="flex flex-col items-center justify-center h-full gap-4 p-8 text-center">
      <FileTypeIcon extension={extension || undefined} type="file" />
      <div>
        <p className="text-sm font-medium text-foreground">{tab.name}</p>
        <p className="text-xs text-foreground-subtle mt-1 max-w-sm">
          此格式需要在系统默认应用中查看
        </p>
      </div>
      <button
        type="button"
        onClick={handleOpenExternal}
        className="px-4 py-2 text-xs rounded-lg border border-border bg-surface-elevated
                   text-foreground hover:border-accent hover:bg-accent/5 transition-colors"
      >
        在默认应用中打开
      </button>
    </div>
  )
}
