'use client'

import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion'

export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const reduce = useReducedMotion()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    mass: 0.3,
    restDelta: 0.001,
  })

  return (
    <motion.div
      aria-hidden
      style={{
        scaleX: reduce ? scrollYProgress : scaleX,
        willChange: 'transform',
        transform: 'translateZ(0)',
      }}
      className="pointer-events-none fixed top-0 inset-x-0 z-[120] h-0.5 origin-left bg-brand rtl:origin-right"
    />
  )
}
