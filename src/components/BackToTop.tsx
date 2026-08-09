'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp } from 'lucide-react'

export function BackToTop() {
  const [visible, setVisible] = useState(false)
  const ticking = useRef(false)

  useEffect(() => {
    const update = () => {
      ticking.current = false
      setVisible(window.scrollY > 700)
    }
    const onScroll = () => {
      if (ticking.current) return
      ticking.current = true
      window.requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const toTop = useCallback(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
  }, [])

  return (
    <button
      type="button"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={toTop}
      style={{
        marginBottom: 'env(safe-area-inset-bottom)',
        willChange: 'opacity, transform',
        touchAction: 'manipulation',
      }}
      className={`fixed bottom-24 start-4 sm:start-6 z-[105] flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background/70 text-foreground backdrop-blur transition-[opacity,transform] duration-300 hover:border-brand hover:text-brand motion-reduce:transition-none ${
        visible ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-3'
      }`}
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  )
}
