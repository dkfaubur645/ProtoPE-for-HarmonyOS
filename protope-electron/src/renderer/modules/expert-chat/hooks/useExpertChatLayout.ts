import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { EXPERT_CHAT_LAYOUT } from '@shared/constants'

export interface ExpertChatLayoutState {
  containerRef: RefObject<HTMLDivElement>
  sidebarVisible: boolean
  compactChat: boolean
  toggleSidebar: () => void
  chatContainerClassName: string
  chatOuterClassName: string
}

export function useExpertChatLayout(): ExpertChatLayoutState {
  const containerRef = useRef<HTMLDivElement>(null)
  const [windowWidth, setWindowWidth] = useState(0)
  const [userSidebarOpen, setUserSidebarOpen] = useState(true)

  useEffect(() => {
    const element = containerRef.current
    if (!element) return

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      setWindowWidth(width)
    })

    observer.observe(element)
    setWindowWidth(element.getBoundingClientRect().width)

    return () => observer.disconnect()
  }, [])

  const sidebarCanFit =
    windowWidth >= EXPERT_CHAT_LAYOUT.sidebarWidth + EXPERT_CHAT_LAYOUT.compactThreshold
  const sidebarVisible = userSidebarOpen && sidebarCanFit
  const mainWidth = windowWidth - (sidebarVisible ? EXPERT_CHAT_LAYOUT.sidebarWidth : 0)
  const compactChat = mainWidth > 0 && mainWidth < EXPERT_CHAT_LAYOUT.compactThreshold

  useEffect(() => {
    if (sidebarCanFit) {
      setUserSidebarOpen(true)
    }
  }, [sidebarCanFit])

  const toggleSidebar = useCallback(() => {
    setUserSidebarOpen((open) => !open)
  }, [])

  const chatContainerClassName = useMemo(
    () =>
      compactChat
        ? 'w-full mx-auto'
        : 'w-full max-w-[800px] mx-auto',
    [compactChat]
  )

  const chatOuterClassName = useMemo(
    () => (compactChat ? 'px-6' : 'px-4'),
    [compactChat]
  )

  return {
    containerRef,
    sidebarVisible,
    compactChat,
    toggleSidebar,
    chatContainerClassName,
    chatOuterClassName
  }
}
