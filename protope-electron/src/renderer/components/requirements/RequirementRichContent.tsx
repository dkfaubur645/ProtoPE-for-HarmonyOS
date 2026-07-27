import { useMemo } from 'react'
import { ChatMarkdown } from '@renderer/components/chat/ChatMarkdown'
import { usePreviewServer } from '@renderer/hooks/usePreviewServer'
import { useFileTreeStore } from '@renderer/stores/useFileTreeStore'
import { buildPreviewPageUrl } from '@renderer/services/preview/previewPath'
import { joinPath } from '@renderer/components/file-tree/tree-utils'
import { resolveRequirementMarkdownImages } from '@shared/requirements/requirementMarkdownImages'
import type { RequirementItem } from '@shared/types/requirements'

interface RequirementRichContentProps {
  item: Pick<RequirementItem, 'description' | 'descriptionFormat'>
  compact?: boolean
}

export function RequirementRichContent({ item, compact = true }: RequirementRichContentProps) {
  const rootPath = useFileTreeStore((s) => s.rootPath)
  const { info: previewServerInfo } = usePreviewServer(rootPath)

  const text = item.description.trim()

  const renderedMarkdown = useMemo(() => {
    if (item.descriptionFormat !== 'markdown') return text
    return resolveRequirementMarkdownImages(text, (relativePath) => {
      if (!rootPath || !previewServerInfo) return null
      const absolutePath = joinPath(rootPath, relativePath)
      return buildPreviewPageUrl(previewServerInfo.baseUrl, rootPath, absolutePath)
    })
  }, [item.descriptionFormat, previewServerInfo, rootPath, text])

  if (!text) {
    return <p className="text-xs text-foreground-subtle italic">暂无文字描述</p>
  }

  if (item.descriptionFormat === 'markdown') {
    return <ChatMarkdown content={renderedMarkdown} compact={compact} />
  }

  return (
    <p className="text-xs text-foreground-muted leading-relaxed whitespace-pre-wrap">{text}</p>
  )
}
