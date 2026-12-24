'use client'

import { useLayoutEffect, useRef, type RefObject } from 'react'

const DURATION_MS = 520

/** Slides list items from their old places to their new ones whenever `order` changes. */
export function useReorder(list: RefObject<HTMLElement | null>, order: string): void {
  const places = useRef(new Map<string, number>())

  useLayoutEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const next = new Map<string, number>()
    for (const item of list.current?.children ?? []) {
      if (!(item instanceof HTMLElement) || !item.dataset.id) continue
      const top = item.offsetTop
      const before = places.current.get(item.dataset.id)
      next.set(item.dataset.id, top)
      if (still || typeof item.animate !== 'function') continue
      if (before === undefined) {
        if (places.current.size > 0) item.animate([{ opacity: 0, transform: 'translateY(-14px)' }, {}], { duration: 260, easing: 'ease-out' })
      } else if (before !== top) {
        item.animate([{ transform: `translateY(${before - top}px)` }, { transform: 'none' }], {
          duration: DURATION_MS,
          easing: 'cubic-bezier(0.3, 0.9, 0.35, 1)',
        })
      }
    }
    places.current = next
  }, [list, order])
}
