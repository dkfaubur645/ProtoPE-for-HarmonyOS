import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { useThemeInit } from '@renderer/hooks/useTheme'
import { useWritePermissionStore } from '@renderer/stores/useWritePermissionStore'
import { useThemeStore } from '@renderer/stores/useThemeStore'
import { preloadMermaid } from '@renderer/components/chat/mermaidConfig'
import './styles/globals.css'

useWritePermissionStore.getState().hydrate()

function blockRendererReload(): void {
  window.addEventListener(
    'keydown',
    (e) => {
      if (!(e.metaKey || e.ctrlKey)) return
      if (e.key.toLowerCase() === 'r') {
        e.preventDefault()
      }
    },
    true
  )
}

blockRendererReload()

function Root() {
  useThemeInit()
  const resolved = useThemeStore((s) => s.resolved)

  useEffect(() => {
    preloadMermaid(resolved)
  }, [resolved])

  return <App />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>
)
