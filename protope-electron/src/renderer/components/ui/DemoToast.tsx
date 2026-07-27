import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '@renderer/stores/useAppStore'
import { toastVariants } from '@renderer/lib/motion'

export function DemoToast() {
  const demoToast = useAppStore((s) => s.demoToast)

  return (
    <AnimatePresence>
      {demoToast ? (
        <motion.div
          key={demoToast.id}
          variants={toastVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed top-12 right-4 z-50
                     px-5 py-4 rounded-2xl min-w-[320px] max-w-md
                     glass border border-border/60 shadow-panel"
        >
          <p className="text-sm font-semibold text-foreground mb-1">{demoToast.title}</p>
          <p className="text-xs text-foreground-muted whitespace-pre-line leading-relaxed">
            {demoToast.message}
          </p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
