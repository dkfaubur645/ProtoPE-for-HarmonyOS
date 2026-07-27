import { useState } from 'react'
import { useWebSearchConfigStore } from '@renderer/stores/useWebSearchConfigStore'
import { useIPC } from '@renderer/hooks/useIPC'
import { Button } from '@renderer/components/ui/Button'
import {
  WEB_SEARCH_PROVIDERS,
  WEB_SEARCH_RESULT_COUNT_MIN,
  WEB_SEARCH_RESULT_COUNT_MAX,
  getWebSearchProviderGuide
} from '@shared/webSearch/providers'
import type { WebSearchProviderId } from '@shared/types/webSearch'
import { WebSearchProviderInfoPopover } from './WebSearchProviderInfoPopover'

const inputClass =
  'w-full px-3 py-2 text-sm bg-surface-elevated border border-border rounded-xl outline-none focus:border-accent text-foreground placeholder:text-foreground-subtle font-mono'

const selectClass = `${inputClass} appearance-none pr-10 cursor-pointer`

function SelectChevron() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-foreground-subtle"
    >
      <path
        d="M6 9l6 6 6-6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function WebSearchSettings() {
  const ipc = useIPC()
  const provider = useWebSearchConfigStore((s) => s.provider)
  const apiKey = useWebSearchConfigStore((s) => s.apiKey)
  const resultCount = useWebSearchConfigStore((s) => s.resultCount)
  const setProvider = useWebSearchConfigStore((s) => s.setProvider)
  const setApiKey = useWebSearchConfigStore((s) => s.setApiKey)
  const setResultCount = useWebSearchConfigStore((s) => s.setResultCount)

  const [testing, setTesting] = useState(false)
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null)

  const activeGuide = getWebSearchProviderGuide(provider)

  const handleTest = async () => {
    setTesting(true)
    setFeedback(null)
    try {
      const result = await ipc.testWebSearchConnection({
        provider,
        apiKey: apiKey.trim(),
        query: '今天天气',
        count: Math.min(resultCount, 3)
      })
      if (result.success && result.data) {
        setFeedback({
          success: result.data.ok,
          message: result.data.message
        })
      } else {
        setFeedback({
          success: false,
          message: result.error ?? '连接测试失败'
        })
      }
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">联网搜索</h2>
        <p className="text-xs text-foreground-muted leading-relaxed">
          联网搜索使用第三方服务，可能产生费用。ProtoPE 不代收费用，实际用量与扣费以服务商账单为准。
        </p>
      </div>

      <section className="space-y-3">
        <h3 className="text-sm font-medium text-foreground">推荐服务（国内可直接使用）</h3>
        <div className="space-y-2">
          {WEB_SEARCH_PROVIDERS.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 p-3 rounded-xl border border-border-subtle bg-surface-elevated/60"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                  {item.recommended ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent/10 text-accent">
                      推荐
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] text-foreground-muted mt-1 leading-relaxed">
                  {item.tagline}
                </p>
              </div>
              <WebSearchProviderInfoPopover provider={item} align="end" />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 p-4 rounded-xl border border-border-subtle bg-surface-elevated/40">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <label className="block text-xs text-foreground-muted">当前服务商</label>
            <WebSearchProviderInfoPopover provider={activeGuide} />
          </div>
          <div className="relative">
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as WebSearchProviderId)}
              className={selectClass}
            >
              {WEB_SEARCH_PROVIDERS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">API Key</label>
          <input
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={activeGuide.apiKeyHint}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-xs text-foreground-muted mb-1.5">单次检索条数</label>
          <div className="relative">
            <select
              value={resultCount}
              onChange={(e) => setResultCount(Number.parseInt(e.target.value, 10))}
              className={selectClass}
            >
              {Array.from(
                { length: WEB_SEARCH_RESULT_COUNT_MAX - WEB_SEARCH_RESULT_COUNT_MIN + 1 },
                (_, index) => WEB_SEARCH_RESULT_COUNT_MIN + index
              ).map((count) => (
                <option key={count} value={count}>
                  {count} 条
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            size="md"
            disabled={testing || !apiKey.trim()}
            isLoading={testing}
            onClick={() => void handleTest()}
            className="rounded-xl"
          >
            连接测试
          </Button>
          {feedback ? (
            <span
              className={`text-[11px] ${feedback.success ? 'text-success' : 'text-danger'}`}
            >
              {feedback.message}
            </span>
          ) : null}
        </div>
      </section>
    </div>
  )
}
