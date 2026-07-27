import { createContext, useContext, type ReactNode } from 'react'
import { useExpertChatLayout, type ExpertChatLayoutState } from './hooks/useExpertChatLayout'

const ExpertChatLayoutContext = createContext<ExpertChatLayoutState | null>(null)

export function ExpertChatLayoutProvider({ children }: { children: ReactNode }) {
  const layout = useExpertChatLayout()
  return (
    <ExpertChatLayoutContext.Provider value={layout}>{children}</ExpertChatLayoutContext.Provider>
  )
}

export function useExpertChatLayoutContext(): ExpertChatLayoutState {
  const context = useContext(ExpertChatLayoutContext)
  if (!context) {
    throw new Error('useExpertChatLayoutContext must be used within ExpertChatLayoutProvider')
  }
  return context
}
