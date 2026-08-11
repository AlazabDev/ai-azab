'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import { X, Maximize2, ChevronLeft, ChevronRight } from 'lucide-react'

import { useLang } from '@/i18n/LanguageProvider'
import { galleryCopy, galleryItems, type GalleryCategory } from '@/i18n/extras'

import bim from '@/assets/project-bim.jpg'
import compound from '@/assets/project-compound.jpg'
import tower from '@/assets/project-tower.jpg'
import villa from '@/assets/project-villa.jpg'
import office from '@/assets/project-office.jpg'
import site from '@/assets/project-site.jpg'

const imageMap: Record<string, string> = {
  'bim-admin': bim,
  compound,
  tower,
  villa,
  office,
  site,
}

const filters: GalleryCategory[] = ['all', 'residential', 'commercial', 'bim', 'supervision']

export function Gallery() {
  const { lang, isRTL } = useLang()
  const c = galleryCopy[lang]
  const [active, setActive] = useState<GalleryCategory>('all')
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)

  const items = useMemo(
    () => (active === 'all' ? galleryItems : galleryItems.filter((i) => i.category === active)),
    [active],
  )
  const openItem = openIndex !== null ? items[openIndex] ?? null : null

  const close = useCallback(() => {
    setOpenIndex(null)
    triggerRef.current?.focus()
  }, [])
  const step = useCallback(
    (dir: number) => setOpenIndex((i) => (i === null ? i : (i + dir + items.length) % items.length)),
    [items.length],
  )

  const SWIPE_THRESHOLD = 50
  const VELOCITY_THRESHOLD = 400

  const handleSwipe = useCallback(
    (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      const offset = info.offset.x
      const velocity = info.velocity.x
      const direction = isRTL ? -1 : 1
      if (offset * direction < -SWIPE_THRESHOLD || velocity * direction < -VELOCITY_THRESHOLD) {
        step(1)
      } else if (offset * direction > SWIPE_THRESHOLD || velocity * direction > VELOCITY_THRESHOLD) {
        step(-1)
      }
    },
    [isRTL, step],
  )

  useEffect(() => {
    if (openIndex === null) return
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        step(isRTL ? -1 : 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        step(isRTL ? 1 : -1)
      }
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [openIndex, close, step, isRTL])


  return (
    <section id="projects" className="py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{c.eyebrow}</span>
            <h2 className="mt-4 text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-tight">
              {c.title}
            </h2>
            <p className="mt-5 text-base text-muted-foreground leading-relaxed">{c.subtitle}</p>
          </div>
          <a
            href="#contact"
            className="rounded-full border border-border px-6 py-3 text-sm font-bold text-foreground hover:border-brand hover:text-brand transition-colors"
          >
            {c.cta}
          </a>
        </div>

        <div className="mt-10 -mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filters.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => { setActive(f); setOpenIndex(null) }}
              aria-pressed={active === f}
              className={`shrink-0 rounded-full border px-5 py-2.5 text-sm font-bold transition-colors ${
                active === f
                  ? 'border-brand bg-brand text-brand-foreground'
                  : 'border-border text-muted-foreground hover:border-brand hover:text-brand'
              }`}
            >
              {c.filters[f]}
            </button>
          ))}
        </div>

        <motion.div layout className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {items.map((p, idx) => (
              <motion.button
                key={p.id}
                layout
                type="button"
                onClick={(e) => {
                  triggerRef.current = e.currentTarget as HTMLElement
                  setOpenIndex(idx)
                }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                transition={{ duration: 0.35 }}
                className="group relative overflow-hidden rounded-2xl border border-border text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={imageMap[p.id]}
                  alt={p.title[lang]}
                  loading="lazy"
                  width={1200}
                  height={900}
                  className="h-72 w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute top-4 end-4 flex h-9 w-9 items-center justify-center rounded-full bg-background/70 text-foreground opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
                  <Maximize2 className="h-4 w-4" />
                </span>
                <span className="absolute inset-x-0 bottom-0 block bg-gradient-to-t from-background via-background/80 to-transparent p-6">
                  <span className="text-xs font-bold uppercase tracking-widest text-brand">{p.tag[lang]}</span>
                  <span className="mt-1.5 block text-lg font-bold text-foreground">{p.title[lang]}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{p.meta[lang]}</span>
                </span>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      <AnimatePresence>
        {openItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-background/90 p-4 backdrop-blur"
            onClick={close}
            role="dialog"
            aria-modal="true"
            aria-label={openItem.title[lang]}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-card"
            >
              <button
                ref={closeRef}
                type="button"
                onClick={close}
                aria-label={c.close}
                className="absolute top-4 end-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background/70 text-foreground backdrop-blur hover:border-brand hover:text-brand"
              >
                <X className="h-4 w-4" />
              </button>
              {items.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label={c.prev}
                    className="absolute start-3 top-[22%] z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background/70 text-foreground backdrop-blur hover:border-brand hover:text-brand"
                  >
                    {isRTL ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label={c.next}
                    className="absolute end-3 top-[22%] z-10 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background/70 text-foreground backdrop-blur hover:border-brand hover:text-brand"
                  >
                    {isRTL ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                  </button>
                </>
              )}

              <motion.div
                drag={items.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={handleSwipe}
                className="relative max-h-[45vh] w-full cursor-grab touch-pan-y active:cursor-grabbing"
              >
                <img
                  src={imageMap[openItem.id]}
                  alt={openItem.title[lang]}
                  width={1200}
                  height={900}
                  className="max-h-[45vh] w-full object-cover select-none"
                  draggable={false}
                />
                {items.length > 1 && (
                  <span className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center sm:hidden">
                    <span className="rounded-full bg-background/60 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-foreground/80 backdrop-blur">
                      {c.swipeHint}
                    </span>
                  </span>
                )}
              </motion.div>
              <div className="p-6 sm:p-8">
                <span className="text-xs font-bold uppercase tracking-widest text-brand">{openItem.tag[lang]}</span>
                <h3 className="mt-2 text-2xl font-black text-foreground">{openItem.title[lang]}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{openItem.desc[lang]}</p>
                <p className="mt-4 text-xs font-semibold text-foreground/80">{openItem.meta[lang]}</p>
                <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
                  {c.counter.replace('{i}', String((openIndex ?? 0) + 1)).replace('{n}', String(items.length))}
                </p>

              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
