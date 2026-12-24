const ISO_DURATION = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/

/** YouTube writes 3 minutes 7 seconds as PT3M7S. Live streams have no length, or P0D. */
export function parseDuration(text: string | undefined): number | null {
  const match = text?.match(ISO_DURATION)
  if (!match) return null
  const [days = 0, hours = 0, minutes = 0, seconds = 0] = match.slice(1).map((part) => Number(part ?? 0))
  return ((days * 24 + hours) * 60 + minutes) * 60 + seconds || null
}
