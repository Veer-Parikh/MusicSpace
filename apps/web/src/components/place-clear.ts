const GAP = 12
const SHEET_WIDTH = 480
const NARROWEST_BESIDE = 340
const SHORTEST_BELOW = 140

const overlaps = (a: DOMRect, b: DOMRect): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** Moves a short message to the top if it would lie on a video, and out of sight if there is no room there either. */
export function keepOffVideo(message: HTMLElement): void {
  const video = document.querySelector('[data-keep-clear]')?.getBoundingClientRect()
  for (const edge of ['bottom', 'top', 'none']) {
    message.dataset.edge = edge
    if (!video || !overlaps(message.getBoundingClientRect(), video)) return
  }
}

/** YouTube allows nothing on top of a video, so a sheet opens beside or below one that is playing. */
export function placeClear(sheet: HTMLElement): void {
  const video = document.querySelector('[data-keep-clear]')
  sheet.toggleAttribute('data-clear-of-video', video !== null)
  sheet.removeAttribute('style')
  if (!video) return

  const beside = window.innerWidth - video.getBoundingClientRect().right - 2 * GAP
  if (beside >= NARROWEST_BESIDE) {
    sheet.style.width = `${Math.min(SHEET_WIDTH, beside)}px`
    sheet.style.marginRight = `${GAP}px`
    return
  }
  const below = () => window.innerHeight - video.getBoundingClientRect().bottom - 2 * GAP
  if (below() < SHORTEST_BELOW) video.scrollIntoView({ block: 'start', behavior: 'instant' })
  sheet.style.marginBottom = `${GAP}px`
  sheet.style.maxHeight = `${Math.max(SHORTEST_BELOW, below())}px`
}
