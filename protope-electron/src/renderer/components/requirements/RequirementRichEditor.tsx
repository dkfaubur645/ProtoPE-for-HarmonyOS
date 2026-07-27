import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  MDXEditor,
  type MDXEditorMethods,
  headingsPlugin,
  listsPlugin,
  quotePlugin,
  linkPlugin,
  linkDialogPlugin,
  imagePlugin,
  markdownShortcutPlugin,
  toolbarPlugin,
  BoldItalicUnderlineToggles,
  CreateLink,
  InsertImage,
  ListsToggle,
  UndoRedo
} from '@mdxeditor/editor'
import {
  normalizeRequirementMarkdownImages,
  resolveRequirementMarkdownImages
} from '@shared/requirements/requirementMarkdownImages'
import { requirementEditorIconFor } from './RequirementEditorIcons'
import { RequirementEditorPolishOverlay } from './RequirementEditorPolishOverlay'
import '@mdxeditor/editor/style.css'
import '@renderer/styles/requirement-rich-editor.css'

interface RequirementRichEditorProps {
  value: string
  onChange: (value: string) => void
  onUploadImage?: (file: File) => Promise<string | null>
  resolveImageUrl?: (relativePath: string) => string | null
  disabled?: boolean
  placeholder?: string
  polishOverlayPhase?: 'hidden' | 'active' | 'fading'
}

export function RequirementRichEditor({
  value,
  onChange,
  onUploadImage,
  resolveImageUrl,
  disabled = false,
  placeholder = '描述该页面或弹窗的功能需求…',
  polishOverlayPhase = 'hidden'
}: RequirementRichEditorProps) {
  const editorRef = useRef<MDXEditorMethods>(null)

  const displayMarkdown = useMemo(() => {
    if (!resolveImageUrl) return value
    return resolveRequirementMarkdownImages(value, resolveImageUrl)
  }, [resolveImageUrl, value])

  useEffect(() => {
    const editor = editorRef.current
    if (!editor) return
    const current = editor.getMarkdown()
    if (current === displayMarkdown) return
    editor.setMarkdown(displayMarkdown)
  }, [displayMarkdown])

  const handleChange = useCallback(
    (raw: string) => {
      onChange(normalizeRequirementMarkdownImages(raw))
    },
    [onChange]
  )

  const handleImageUpload = useCallback(
    async (file: File): Promise<string> => {
      if (!onUploadImage) return ''
      const url = await onUploadImage(file)
      return url ?? ''
    },
    [onUploadImage]
  )

  return (
    <div
      className={`
        requirement-rich-editor relative rounded-lg border border-border overflow-hidden
        bg-surface ${disabled ? 'opacity-60 pointer-events-none' : ''}
      `}
    >
      <RequirementEditorPolishOverlay phase={polishOverlayPhase} />
      <MDXEditor
        ref={editorRef}
        markdown={displayMarkdown}
        onChange={handleChange}
        placeholder={placeholder}
        readOnly={disabled}
        iconComponentFor={requirementEditorIconFor}
        contentEditableClassName="prose prose-sm max-w-none min-h-[160px] px-3 py-2 text-foreground text-[12px] leading-relaxed"
        plugins={[
          headingsPlugin(),
          listsPlugin(),
          quotePlugin(),
          linkPlugin(),
          linkDialogPlugin(),
          imagePlugin({
            imageUploadHandler: onUploadImage ? handleImageUpload : undefined
          }),
          markdownShortcutPlugin(),
          toolbarPlugin({
            toolbarContents: () => (
              <>
                <UndoRedo />
                <BoldItalicUnderlineToggles />
                <ListsToggle />
                <CreateLink />
                {onUploadImage ? <InsertImage /> : null}
              </>
            )
          })
        ]}
      />
    </div>
  )
}
