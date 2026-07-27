import { motion } from 'framer-motion'
import { logoVariants } from '@renderer/lib/motion'
import { APP_NAME } from '@shared/constants'
import appIconUrl from '@icon/icon.svg?url'

export function Logo() {
  return (
    <motion.div
      variants={logoVariants}
      initial="hidden"
      animate="visible"
      className="flex flex-col items-center gap-4"
    >
      <motion.div
        whileHover={{ scale: 1.04 }}
        transition={{ type: 'spring', stiffness: 320, damping: 22 }}
        className="relative flex items-center justify-center w-[88px] h-[88px] rounded-[22px]
                   shadow-medium overflow-hidden"
      >
        <img
          src={appIconUrl}
          alt=""
          className="w-full h-full object-cover select-none pointer-events-none"
          draggable={false}
        />
      </motion.div>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">{APP_NAME}</h1>
    </motion.div>
  )
}
