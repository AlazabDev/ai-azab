'use client'

import { motion } from 'framer-motion'
import { Quote, Star } from 'lucide-react'
import { useLang } from '@/i18n/LanguageProvider'
import { testimonials, testimonialsCopy } from '@/i18n/extras'

export function Testimonials() {
  const { lang } = useLang()
  const c = testimonialsCopy[lang]

  return (
    <section id="testimonials" className="py-24 sm:py-32 border-t border-border">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand">{c.eyebrow}</span>
          <h2 className="mt-4 text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-tight">
            {c.title}
          </h2>
          <p className="mt-5 text-base text-muted-foreground leading-relaxed">{c.subtitle}</p>
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {testimonials.map((item, i) => (
            <motion.figure
              key={item.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="flex h-full flex-col rounded-2xl border border-border bg-card p-7 transition-colors hover:border-brand/50"
            >
              <Quote className="h-6 w-6 text-brand" aria-hidden />
              <blockquote className="mt-4 flex-1 text-base leading-relaxed text-foreground/90">
                {item.quote[lang]}
              </blockquote>
              <div className="mt-6 flex items-center gap-1" aria-label="5 / 5">
                {Array.from({ length: 5 }).map((_, s) => (
                  <Star key={s} className="h-3.5 w-3.5 fill-brand text-brand" aria-hidden />
                ))}
              </div>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-border pt-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/15 text-sm font-black text-brand">
                  {item.initials}
                </span>
                <span>
                  <span className="block text-sm font-bold text-foreground">{item.name[lang]}</span>
                  <span className="block text-xs text-muted-foreground">{item.role[lang]}</span>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  )
}
