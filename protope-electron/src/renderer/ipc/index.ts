import type { ProtoPEAPI } from '@shared/types/api'

export function getIPC(): ProtoPEAPI {
  if (!window.protope) {
    throw new Error('ProtoPE API unavailable — preload not loaded')
  }
  return window.protope
}
