import type { Sample } from './samples.ts'

const PAPER = '#F3EFE2'

/** A 16:9 record sleeve in the sample's two colours. Four plain cut-paper designs. */
export function sampleArt({ id, colours: [first, second] }: Sample): string {
  const design = Number(id.slice(1)) % 4
  const shapes = [
    `<circle cx="160" cy="180" r="120" fill="${second}"/><rect x="160" width="160" height="180" fill="${PAPER}" opacity=".16"/><circle cx="250" cy="46" r="22" fill="${PAPER}"/>`,
    Array.from({ length: 6 }, (_, i) => `<rect x="${i * 56 - 8}" y="${i * 14}" width="28" height="180" fill="${i % 2 ? PAPER : second}"/>`).join(''),
    `<path d="M0 180A180 180 0 0 1 180 0H320V180Z" fill="${second}"/><path d="M90 180A110 110 0 0 1 200 70H320V180Z" fill="${first}"/><circle cx="286" cy="150" r="46" fill="${PAPER}"/>`,
    `<path d="M0 0L320 180H0Z" fill="${second}"/><rect x="196" y="24" width="96" height="14" fill="${PAPER}"/><rect x="196" y="50" width="62" height="14" fill="${PAPER}"/>`,
  ]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${first}"/>${shapes[design]}</svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
