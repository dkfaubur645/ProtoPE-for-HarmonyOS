import type { ReactNode } from 'react'
import type { IconKey } from '@mdxeditor/editor'

const stroke = 1.75

function IconPath({ d }: { d: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}>
      <path d={d} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconPoly({ children }: { children: ReactNode }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}>
      {children}
    </svg>
  )
}

export function requirementEditorIconFor(name: IconKey) {
  switch (name) {
    case 'undo':
      return (
        <IconPoly>
          <path d="M9 7H5v4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 11c1.5-3 4-5 7-5 4 0 7 3 7 7s-3 7-7 7" strokeLinecap="round" />
        </IconPoly>
      )
    case 'redo':
      return (
        <IconPoly>
          <path d="M15 7h4v4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M19 11c-1.5-3-4-5-7-5-4 0-7 3-7 7s3 7 7 7" strokeLinecap="round" />
        </IconPoly>
      )
    case 'format_bold':
      return <IconPath d="M7 5h6a3 3 0 0 1 0 6H7V5zm0 6h7a3 3 0 0 1 0 6H7v-6z" />
    case 'format_italic':
      return (
        <IconPoly>
          <line x1="19" y1="4" x2="10" y2="4" />
          <line x1="14" y1="20" x2="5" y2="20" />
          <line x1="15" y1="4" x2="9" y2="20" />
        </IconPoly>
      )
    case 'format_underlined':
      return (
        <IconPoly>
          <path d="M7 4v7a5 5 0 0 0 10 0V4" strokeLinecap="round" />
          <line x1="5" y1="20" x2="19" y2="20" />
        </IconPoly>
      )
    case 'format_list_bulleted':
      return (
        <IconPoly>
          <line x1="9" y1="6" x2="20" y2="6" />
          <line x1="9" y1="12" x2="20" y2="12" />
          <line x1="9" y1="18" x2="20" y2="18" />
          <circle cx="5" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="5" cy="18" r="1" fill="currentColor" stroke="none" />
        </IconPoly>
      )
    case 'format_list_numbered':
      return (
        <IconPoly>
          <line x1="10" y1="6" x2="20" y2="6" />
          <line x1="10" y1="12" x2="20" y2="12" />
          <line x1="10" y1="18" x2="20" y2="18" />
          <path d="M4 6h1v4M4 10h2M6 18H4v-2h2v2H4" strokeLinecap="round" />
        </IconPoly>
      )
    case 'link':
      return (
        <IconPoly>
          <path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 5" />
          <path d="M14 11a5 5 0 0 0-7.07 0L5.52 12.41a5 5 0 0 0 7.07 7.07L14 19" />
        </IconPoly>
      )
    case 'add_photo':
      return (
        <IconPoly>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="9" cy="10" r="1.5" />
          <path d="m21 16-5-5-4 4-2-2-5 5" />
        </IconPoly>
      )
    default:
      return (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="12" r="2" />
        </svg>
      )
  }
}
