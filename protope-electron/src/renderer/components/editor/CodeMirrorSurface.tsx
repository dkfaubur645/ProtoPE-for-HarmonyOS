import { useEffect, useRef } from 'react'
import { EditorState, Compartment } from '@codemirror/state'
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  drawSelection,
  dropCursor
} from '@codemirror/view'
import { defaultKeymap, indentWithTab } from '@codemirror/commands'
import { html } from '@codemirror/lang-html'
import { css } from '@codemirror/lang-css'
import { javascript } from '@codemirror/lang-javascript'
import { bracketMatching, indentOnInput, foldGutter } from '@codemirror/language'
import type { EditorTab } from '@renderer/stores/useEditorStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { createCodeMirrorTheme } from './codemirrorTheme'

function languageExtension(language: EditorTab['language']) {
  switch (language) {
    case 'css':
      return css()
    case 'javascript':
      return javascript()
    default:
      return html()
  }
}

interface CodeMirrorSurfaceProps {
  tab: EditorTab
  onChange: (value: string) => void
  onSave: () => void
}

export function CodeMirrorSurface({ tab, onChange, onSave }: CodeMirrorSurfaceProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const viewRef = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const onSaveRef = useRef(onSave)
  const themeCompartment = useRef(new Compartment())
  const isStreaming = useChatStore((s) => s.isStreaming)
  const resolvedTheme = useThemeStore((s) => s.resolved)

  const showGeneratingBadge = Boolean(tab.isStreamingFromAI && isStreaming)

  onChangeRef.current = onChange
  onSaveRef.current = onSave

  useEffect(() => {
    if (!hostRef.current) return

    const saveKeymap = keymap.of([
      {
        key: 'Mod-s',
        run: () => {
          onSaveRef.current()
          return true
        }
      },
      ...defaultKeymap,
      indentWithTab
    ])

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        onChangeRef.current(update.state.doc.toString())
      }
    })

    const state = EditorState.create({
      doc: tab.content,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        highlightActiveLineGutter(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        bracketMatching(),
        indentOnInput(),
        languageExtension(tab.language),
        EditorView.lineWrapping,
        saveKeymap,
        updateListener,
        themeCompartment.current.of(createCodeMirrorTheme(resolvedTheme))
      ]
    })

    const view = new EditorView({ state, parent: hostRef.current })
    viewRef.current = view

    return () => {
      view.destroy()
      viewRef.current = null
    }
  }, [tab.id, tab.language, resolvedTheme])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.dispatch({
      effects: themeCompartment.current.reconfigure(createCodeMirrorTheme(resolvedTheme))
    })
  }, [resolvedTheme])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return

    const current = view.state.doc.toString()
    if (current !== tab.content) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: tab.content }
      })
    }
  }, [tab.content])

  useEffect(() => {
    const view = viewRef.current
    if (!view) return
    view.contentDOM.classList.toggle('opacity-80', showGeneratingBadge)
  }, [showGeneratingBadge])

  return (
    <div className="flex-1 min-h-0 overflow-hidden relative">
      {showGeneratingBadge ? (
        <div className="absolute top-2 right-3 z-10 text-[10px] px-2 py-0.5 rounded-full
                        bg-accent/10 text-accent border border-accent/20">
          AI 生成中…
        </div>
      ) : null}
      <div ref={hostRef} className="h-full w-full" />
    </div>
  )
}
