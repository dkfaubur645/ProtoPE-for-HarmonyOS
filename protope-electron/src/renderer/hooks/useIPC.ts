import { useMemo } from 'react'
import { getIPC } from '@renderer/ipc'
import { createIPCClient } from '@renderer/services/ipc/IPCClient'

export function useIPC() {
  return useMemo(() => createIPCClient(getIPC()), [])
}
