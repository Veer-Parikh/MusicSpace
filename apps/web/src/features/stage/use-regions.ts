'use client'

import type { Rect, Size } from '@musicspace/jukebox/logic'
import { useLayoutEffect, useState, type RefObject } from 'react'

export type RegionName = 'screen' | 'rack' | 'lamps' | 'panel'
export interface Regions {
  stage: Size
  screen: Rect
  /** Missing on narrow screens, where there is no room for the machine. */
  rack: Rect | null
  lamps: Rect
  panel: Rect
}

const measure = (stage: HTMLElement): Regions | null => {
  const frame = stage.getBoundingClientRect()
  if (frame.width === 0 || frame.height === 0) return null
  const rectOf = (name: RegionName): Rect | null => {
    const box = stage.querySelector(`[data-region="${name}"]`)?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return null
    return { x: box.x - frame.x, y: box.y - frame.y, width: box.width, height: box.height }
  }
  const [screen, lamps, panel] = [rectOf('screen'), rectOf('lamps'), rectOf('panel')]
  if (!screen || !lamps || !panel) return null
  return { stage: { width: frame.width, height: frame.height }, screen, rack: rectOf('rack'), lamps, panel }
}

/** Measures the parts of the stage the jukebox is built around, and follows any change of size. */
export function useRegions(stage: RefObject<HTMLElement | null>): Regions | null {
  const [regions, setRegions] = useState<Regions | null>(null)
  useLayoutEffect(() => {
    const element = stage.current
    if (!element) return
    const update = () =>
      setRegions((previous) => {
        const next = measure(element)
        return JSON.stringify(previous) === JSON.stringify(next) ? previous : next
      })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    for (const part of element.querySelectorAll('[data-region]')) observer.observe(part)
    update()
    return () => observer.disconnect()
  }, [stage])
  return regions
}
