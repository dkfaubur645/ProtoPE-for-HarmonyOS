import { APP_NAME, APP_VERSION } from '@shared/constants'
import appIconUrl from '@icon/icon.svg?url'

const CONTACT_ITEMS = [
  { label: 'Creator', value: 'ZHANGXIN' },
  { label: 'E-mail', value: 'me@youi.space', href: 'mailto:me@youi.space' },
  { label: 'WeChat', value: 'ZX_DES' }
] as const

export function AboutSettings() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold text-foreground mb-1">关于 {APP_NAME}</h2>
        <p className="text-xs text-foreground-muted">应用介绍与联系方式</p>
      </div>

      <section className="p-4 rounded-xl border border-border-subtle bg-surface-elevated space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl shadow-soft overflow-hidden shrink-0">
            <img
              src={appIconUrl}
              alt=""
              className="w-full h-full object-cover select-none pointer-events-none"
              draggable={false}
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{APP_NAME}</p>
            <p className="text-xs text-foreground-muted font-mono mt-0.5">v{APP_VERSION}</p>
          </div>
        </div>

        <p className="text-sm text-foreground-muted leading-relaxed">
          {APP_NAME}是基于人工智能实现 LLMtoProto 的工具，它可以实现你的任何想法，从输入框开始你的天才想法吧。
        </p>
      </section>

      <section className="rounded-xl border border-border-subtle overflow-hidden divide-y divide-border-subtle">
        {CONTACT_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-4 px-4 py-3 bg-surface-elevated/40">
            <span className="text-sm text-foreground-muted">{item.label}</span>
            {'href' in item && item.href ? (
              <a
                href={item.href}
                className="text-sm text-foreground hover:text-accent transition-colors"
              >
                {item.value}
              </a>
            ) : (
              <span className="text-sm text-foreground font-medium">{item.value}</span>
            )}
          </div>
        ))}
      </section>
    </div>
  )
}
