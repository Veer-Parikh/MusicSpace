import { ExtrudeGeometry, Path, Shape, ShapeGeometry } from 'three'
import type { WorldRect } from '../logic/index.ts'

export const grow = (rect: WorldRect, by: number): WorldRect => ({
  ...rect,
  width: rect.width + by * 2,
  height: rect.height + by * 2,
})

function trace<T extends Path>(path: T, { cx, cy, width, height }: WorldRect, radius: number): T {
  const r = Math.min(radius, width / 2, height / 2)
  const [left, right, bottom, top] = [cx - width / 2, cx + width / 2, cy - height / 2, cy + height / 2]
  path.moveTo(left + r, bottom)
  path.lineTo(right - r, bottom)
  path.absarc(right - r, bottom + r, r, -Math.PI / 2, 0, false)
  path.lineTo(right, top - r)
  path.absarc(right - r, top - r, r, 0, Math.PI / 2, false)
  path.lineTo(left + r, top)
  path.absarc(left + r, top - r, r, Math.PI / 2, Math.PI, false)
  path.lineTo(left, bottom + r)
  path.absarc(left + r, bottom + r, r, Math.PI, Math.PI * 1.5, false)
  return path
}

export interface Opening {
  rect: WorldRect
  radius: number
}

/** A flat sheet with rounded openings cut through it. */
export function createSheet(outline: WorldRect, openings: readonly Opening[]): ShapeGeometry {
  const sheet = trace(new Shape(), outline, 0.01)
  sheet.holes.push(...openings.map(({ rect, radius }) => trace(new Path(), rect, radius)))
  return new ShapeGeometry(sheet, 12)
}

/** Rounded chrome trim. Its inner edge lies exactly on `opening`. */
export function createTrim({ rect, radius }: Opening, width: number, depth: number): ExtrudeGeometry {
  const bevel = Math.min(width * 0.42, 0.06)
  const trim = trace(new Shape(), grow(rect, width - bevel), radius + width - bevel)
  trim.holes.push(trace(new Path(), grow(rect, bevel), radius + bevel))
  return new ExtrudeGeometry(trim, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 5,
    curveSegments: 12,
  })
}
