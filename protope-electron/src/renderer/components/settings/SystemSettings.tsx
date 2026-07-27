import { useState } from 'react'
import { useIPC } from '@renderer/hooks/useIPC'
import { useAppStore } from '@renderer/stores/useAppStore'
import { useChatStore } from '@renderer/stores/useChatStore'
import { APP_NAME, APP_VERSION } from '@shared/constants'
import { randomUUID } from '@renderer/utils/id'

export function SystemSettings() {
  const ipc = useIPC()
  const [clearing, setClearing] = useState(false)

  const handleClearCache = async () => {
    setClearing(true)
    try {
      const result = await ipc.clearCache()
      if (result.success) {
        useChatStore.getState().clearMessages()
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '缓存已清理',
          message: '应用缓存与临时数据已清除，API Key 与主题设置已保留'
        })
      } else {
        useAppStore.getState().setDemoToast({
          id: randomUUID(),
          title: '清理失败',
          message: result.error ?? '未知错误'
        })
      }
      setTimeout(() => useAppStore.getState().setDemoToast(null), 3500)
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">系统设置</h2>
        <p className="text-xs text-foreground-muted">应用维护与系统信息</p>
      </div>

      <section className="p-4 rounded-xl border border-border-subtle bg-surface-elevated">
        <h3 className="text-sm font-medium text-foreground mb-1">清理缓存</h3>
        <p className="text-xs text-foreground-muted mb-4 leading-relaxed">
          清除网络缓存、临时存储与对话记录。不会删除 API Key、主题偏好和项目文件。
        </p>
        <button
          type="button"
          disabled={clearing}
          onClick={() => void handleClearCache()}
          className="px-4 py-2 text-sm font-medium rounded-xl bg-accent text-accent-foreground
                     hover:bg-accent-hover transition-colors disabled:opacity-50"
        >
          {clearing ? '清理中…' : '清理缓存'}
        </button>
      </section>

      <section className="pt-2 border-t border-border-subtle space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-foreground-muted">应用名称</span>
          <span className="text-foreground">{APP_NAME}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-foreground-muted">版本</span>
          <span className="text-foreground font-mono">{APP_VERSION}</span>
        </div>
      </section>
    </div>
  )
}
