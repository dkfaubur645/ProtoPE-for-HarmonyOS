const FILE_ICONS: Record<string, string> = {
  '.html': '#e34c26',
  '.css': '#264de4',
  '.js': '#f7df1e',
  '.md': '#7c8ea3',
  '.excalidraw': '#8b5cf6',
  '.pdf': '#e74c3c',
  '.doc': '#2b579a',
  '.docx': '#2b579a',
  '.xls': '#217346',
  '.xlsx': '#217346',
  '.jpg': '#9b59b6',
  '.jpeg': '#9b59b6',
  '.png': '#9b59b6',
  '.webp': '#9b59b6',
  '.mp4': '#e67e22'
}

export function FileTypeIcon({ extension, type }: { extension?: string; type: 'file' | 'directory' }) {
  if (type === 'directory') {
    return (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0 text-amber-400/90">
        <path
          d="M3 7v12a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z"
          fill="currentColor"
          fillOpacity="0.2"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    )
  }

  const color = FILE_ICONS[extension ?? ''] ?? 'var(--color-foreground-muted)'

  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"
        fill={color}
        fillOpacity="0.15"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M14 2v6h6" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
}

export function ChevronIcon({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      className={`shrink-0 transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
    >
      <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
