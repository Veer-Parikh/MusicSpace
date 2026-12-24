const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

const graphemes = (text: string): string[] => Array.from(segmenter.segment(text), (part) => part.segment)

/** Up to two characters for a lamp or avatar. Works for any script. */
export function initialsOf(name: string): string {
  const [first, second] = name.trim().split(/\s+/).filter(Boolean)
  if (!first) return '?'
  const letters = second ? [graphemes(first)[0], graphemes(second)[0]] : graphemes(first).slice(0, 2)
  return letters.join('').toUpperCase()
}
