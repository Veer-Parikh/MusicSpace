export interface Size {
  width: number
  height: number
}

/** CSS pixels, measured from the stage's top left corner. */
export interface Rect extends Size {
  x: number
  y: number
}

/** World units at z = 0, measured from the centre of the stage with y pointing up. */
export interface WorldRect extends Size {
  cx: number
  cy: number
}

/** The page lays out the stage in CSS and the scene follows: 100 px is always 1 unit at z = 0. */
export const PX_PER_UNIT = 100
export const RACK_CAPACITY = 24
/** Vertical field of view in degrees. Narrow, so the cabinet stays square to the page. */
export const FIELD_OF_VIEW = 28

export function toWorld(rect: Rect, stage: Size): WorldRect {
  return {
    cx: (rect.x + rect.width / 2 - stage.width / 2) / PX_PER_UNIT,
    cy: (stage.height / 2 - rect.y - rect.height / 2) / PX_PER_UNIT,
    width: rect.width / PX_PER_UNIT,
    height: rect.height / PX_PER_UNIT,
  }
}

/** Distance at which the camera sees exactly the stage's height at z = 0. */
export function cameraDistance(stage: Size): number {
  return stage.height / PX_PER_UNIT / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360)
}

export function slotWidth(rack: WorldRect): number {
  return rack.width / RACK_CAPACITY
}

/** Centre of a rack slot. Slot 0 plays next and sits nearest the turntable, on the left. */
export function slotX(index: number, rack: WorldRect): number {
  return rack.cx - rack.width / 2 + (index + 0.5) * slotWidth(rack)
}
