import { useEffect, useState } from 'react'
import { useIPC } from './useIPC'

export function usePlatform() {
  const ipc = useIPC()
  const [platform, setPlatform] = useState<string>('')

  useEffect(() => {
    ipc.getAppInfo().then((res) => {
      if (res.success && res.data) {
        setPlatform(res.data.platform)
      }
    })
  }, [ipc])

  const isMac = platform === 'darwin'
  const isWindows = platform === 'win32'

  return { platform, isMac, isWindows }
}
