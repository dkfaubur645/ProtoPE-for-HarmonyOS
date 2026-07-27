import type { Variants, Transition } from 'framer-motion'

export const springTransition: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 30
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.96 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] }
  }
}

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1, delayChildren: 0.15 }
  }
}

export const cardHoverVariants: Variants = {
  rest: { opacity: 1, y: 0, scale: 1 },
  hover: {
    opacity: 1,
    y: -6,
    scale: 1.02,
    transition: springTransition
  },
  tap: { opacity: 0.92, y: -2, scale: 0.98 }
}

export const logoVariants: Variants = {
  hidden: { opacity: 0, scale: 0.8, y: 12 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
  }
}

export const toastVariants: Variants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: springTransition
  },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.2 } }
}

export const tabSpring: Transition = {
  type: 'spring',
  stiffness: 500,
  damping: 35,
  mass: 0.8
}

export const titleBarIconSpring: Transition = {
  type: 'spring',
  stiffness: 450,
  damping: 28
}
