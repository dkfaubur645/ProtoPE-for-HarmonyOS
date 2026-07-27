import { create } from 'zustand'
import type { AgentStep } from '@shared/types/ai'

interface AgentState {
  steps: AgentStep[]
  isRunning: boolean
  prompt: string
  resultMessage: string | null

  setSteps: (steps: AgentStep[]) => void
  updateStep: (id: string, updates: Partial<AgentStep>) => void
  setRunning: (running: boolean) => void
  setPrompt: (prompt: string) => void
  setResultMessage: (message: string | null) => void
  reset: () => void
}

export const useAgentStore = create<AgentState>((set) => ({
  steps: [],
  isRunning: false,
  prompt: '',
  resultMessage: null,

  setSteps: (steps) => set({ steps }),
  updateStep: (id, updates) =>
    set((state) => ({
      steps: state.steps.map((s) => (s.id === id ? { ...s, ...updates } : s))
    })),
  setRunning: (running) => set({ isRunning: running }),
  setPrompt: (prompt) => set({ prompt }),
  setResultMessage: (message) => set({ resultMessage: message }),
  reset: () => set({ steps: [], isRunning: false, resultMessage: null })
}))
