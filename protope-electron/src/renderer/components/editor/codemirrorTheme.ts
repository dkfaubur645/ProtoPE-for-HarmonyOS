import { EditorView } from '@codemirror/view'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

function isDarkTheme(): boolean {
  return document.documentElement.getAttribute('data-theme') === 'dark'
}

const lightHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#0033b3', fontWeight: '600' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#067d68' },
  { tag: [t.propertyName], color: '#871094' },
  { tag: [t.function(t.variableName), t.labelName], color: '#7a3e9d' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#1750eb' },
  { tag: [t.definition(t.name), t.separator], color: '#262626' },
  { tag: [t.typeName, t.className, t.number, t.changed, t.annotation], color: '#b75501' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.special(t.string)], color: '#0b6f8a' },
  { tag: [t.meta, t.comment], color: '#6a737d', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.link, color: '#0550ae', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: '#24292f' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#0550ae' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#0a3069' },
  { tag: t.invalid, color: '#cf222e' }
])

const darkHighlight = HighlightStyle.define([
  { tag: t.keyword, color: '#ff7b72', fontWeight: '600' },
  { tag: [t.name, t.deleted, t.character, t.macroName], color: '#79c0ff' },
  { tag: [t.propertyName], color: '#d2a8ff' },
  { tag: [t.function(t.variableName), t.labelName], color: '#d2a8ff' },
  { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: '#79c0ff' },
  { tag: [t.definition(t.name), t.separator], color: '#e6edf3' },
  { tag: [t.typeName, t.className, t.number, t.changed, t.annotation], color: '#ffa657' },
  { tag: [t.operator, t.operatorKeyword, t.url, t.escape, t.regexp, t.special(t.string)], color: '#79c0ff' },
  { tag: [t.meta, t.comment], color: '#8b949e', fontStyle: 'italic' },
  { tag: t.strong, fontWeight: 'bold' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.link, color: '#58a6ff', textDecoration: 'underline' },
  { tag: t.heading, fontWeight: 'bold', color: '#e6edf3' },
  { tag: [t.atom, t.bool, t.special(t.variableName)], color: '#79c0ff' },
  { tag: [t.processingInstruction, t.string, t.inserted], color: '#a5d6ff' },
  { tag: t.invalid, color: '#f85149' }
])

export function createCodeMirrorTheme(resolved: 'light' | 'dark') {
  const dark = resolved === 'dark'

  return [
    syntaxHighlighting(dark ? darkHighlight : lightHighlight, { fallback: true }),
    EditorView.theme({
      '&': {
        height: '100%',
        fontSize: '13px',
        backgroundColor: 'var(--color-surface-elevated)',
        color: 'var(--color-foreground)'
      },
      '.cm-scroller': {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        lineHeight: '1.65'
      },
      '.cm-gutters': {
        backgroundColor: 'var(--color-surface)',
        color: 'var(--color-foreground-subtle)',
        borderRight: '1px solid var(--color-border-subtle)'
      },
      '.cm-activeLine': {
        backgroundColor: 'var(--color-accent-muted)'
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'var(--color-accent-muted)',
        color: 'var(--color-foreground-muted)'
      },
      '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': {
        backgroundColor: dark ? 'rgba(56, 139, 253, 0.28)' : 'rgba(0, 100, 255, 0.18)'
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: 'var(--color-accent)'
      },
      '.cm-matchingBracket, .cm-nonmatchingBracket': {
        backgroundColor: dark ? 'rgba(56, 139, 253, 0.35)' : 'rgba(0, 100, 255, 0.22)'
      }
    })
  ]
}

export function getResolvedTheme(): 'light' | 'dark' {
  return isDarkTheme() ? 'dark' : 'light'
}
