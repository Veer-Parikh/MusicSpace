import { CircleGeometry, LatheGeometry, RingGeometry, Vector2 } from 'three'

/** Proportions of a 7-inch single, relative to its radius. */
export const HOLE = 0.215
export const LABEL = 0.5
const HALF_THICKNESS = 0.018
const SEGMENTS = 96

/** The vinyl: an outline turned around the record's axis, then stood up to face the room. */
export function createVinylGeometry(): LatheGeometry {
  const outline: [radius: number, height: number][] = [
    [HOLE, -HALF_THICKNESS],
    [0.965, -HALF_THICKNESS],
    [0.992, -HALF_THICKNESS * 0.6],
    [1, 0],
    [0.992, HALF_THICKNESS * 0.6],
    [0.965, HALF_THICKNESS],
    [0.955, HALF_THICKNESS * 0.72],
    [LABEL + 0.03, HALF_THICKNESS * 0.72],
    [LABEL, HALF_THICKNESS],
    [HOLE, HALF_THICKNESS],
    [HOLE, -HALF_THICKNESS],
  ]
  const geometry = new LatheGeometry(
    outline.map(([radius, height]) => new Vector2(radius, height)),
    SEGMENTS,
  )
  geometry.rotateX(Math.PI / 2)
  return geometry
}

/** The paper label, in the song's first colour. */
export function createLabelGeometry(): RingGeometry {
  const geometry = new RingGeometry(HOLE, LABEL - 0.015, 64)
  geometry.translate(0, 0, HALF_THICKNESS + 0.002)
  return geometry
}

/** The printed lower half of the label, in the second colour. It also makes the turning visible. */
export function createBandGeometry(): RingGeometry {
  const geometry = new RingGeometry(HOLE + 0.02, LABEL - 0.04, 48, 1, Math.PI * 1.04, Math.PI * 0.92)
  geometry.translate(0, 0, HALF_THICKNESS + 0.004)
  return geometry
}

export function createHubGeometry(): CircleGeometry {
  return new CircleGeometry(HOLE, 32)
}
