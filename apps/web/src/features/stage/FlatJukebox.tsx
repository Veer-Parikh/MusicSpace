import type { Entry } from '@musicspace/contracts'
import { layoutWindow, RACK_CAPACITY, restPose, type Rect, type Size } from '@musicspace/jukebox/logic'
import styles from './FlatJukebox.module.css'
import type { Regions } from './use-regions.ts'

interface FlatJukeboxProps {
  regions: Regions
  queue: readonly Entry[]
  current: Entry | null
  isPlaying: boolean
}

const VINYL = '#17181a'
const SHORTEST_FLUTING = 60
const COLUMN = { inset: 26, width: 22, pieces: 7 }

const Frame = ({ rect, fill, inset = 0 }: { rect: Rect; fill: string; inset?: number }) => (
  <g>
    <rect x={rect.x - 9 - inset} y={rect.y - 9 - inset} width={rect.width + 18 + inset * 2} height={rect.height + 18 + inset * 2} rx={14} className={styles.trim} />
    <rect x={rect.x - inset} y={rect.y - inset} width={rect.width + inset * 2} height={rect.height + inset * 2} rx={7} fill={fill} />
  </g>
)

const Columns = ({ stage, colours }: { stage: Size; colours: readonly [string, string] }) => {
  const height = (stage.height - 56) / COLUMN.pieces
  return (
    <g>
      {[COLUMN.inset, stage.width - COLUMN.inset].map((centre) =>
        Array.from({ length: COLUMN.pieces }, (_, i) => (
          <g key={`${centre}-${i}`}>
            <rect
              x={centre - COLUMN.width / 2}
              y={28 + i * height}
              width={COLUMN.width}
              height={height}
              className={styles.column}
              style={{ fill: `color-mix(in oklab, ${colours[0]}, ${colours[1]} ${Math.round((i * 100) / (COLUMN.pieces - 1))}%)` }}
            />
            <rect x={centre - COLUMN.width / 2 - 3} y={24 + i * height} width={COLUMN.width + 6} height={8} rx={2} className={styles.band} />
          </g>
        )),
      )}
    </g>
  )
}

/** The jukebox without 3D: a finished drawing for devices that can't run the scene, and for anyone who prefers it. */
export function FlatJukebox({ regions, queue, current, isPlaying }: FlatJukeboxProps) {
  const { stage, screen, rack, lamps, panel, fluting } = regions
  const window = rack && { cx: rack.x + rack.width / 2, cy: rack.y + rack.height / 2, width: rack.width, height: rack.height }
  const layout = window && layoutWindow(window)
  return (
    <svg className={styles.cabinet} viewBox={`0 0 ${stage.width} ${stage.height}`} aria-hidden="true" data-testid="flat-jukebox">
      <rect width={stage.width} height={stage.height} className={styles.enamel} />
      {rack && <Columns stage={stage} colours={current?.colours ?? ['#ffc46b', '#c8553d']} />}
      {(fluting.width < SHORTEST_FLUTING ? [] : [0.18, 0.5, 0.82]).map((share) => (
        <line key={share} x1={fluting.x} x2={fluting.x + fluting.width} y1={fluting.y + fluting.height * share} y2={fluting.y + fluting.height * share} className={styles.flute} />
      ))}
      <Frame rect={panel} fill="#0b2728" inset={rack ? 14 : 0} />
      <Frame rect={screen} fill="#0a0b0b" />
      {window && layout && rack && (
        <g>
          <Frame rect={rack} fill="#0b2728" />
          <rect x={rack.x} y={rack.y + rack.height * 0.9} width={rack.width} height={rack.height * 0.1} fill="#1c4d4f" />
          <line x1={rack.x} x2={rack.x + rack.width} y1={rack.y + 13} y2={rack.y + 13} className={styles.rail} />
          <g transform={`translate(${layout.turntableX} ${window.cy})`}>
            <circle r={layout.radius * 1.08} className={styles.platter} />
            {current && (
              <g className={styles.spin} data-playing={isPlaying}>
                <circle r={layout.radius} fill={VINYL} />
                {[0.88, 0.76, 0.64].map((r) => (
                  <circle key={r} r={layout.radius * r} className={styles.groove} />
                ))}
                <circle r={layout.radius * 0.48} fill={current.colours[0]} />
                <path d={`M${-layout.radius * 0.48} 0A${layout.radius * 0.48} ${layout.radius * 0.48} 0 0 0 ${layout.radius * 0.48} 0Z`} fill={current.colours[1]} />
              </g>
            )}
            <circle r={layout.radius * 0.17} className={styles.hub} />
          </g>
          {queue
            .slice(0, RACK_CAPACITY)
            .map((entry, i) => ({ entry, i }))
            .sort((a, b) => b.i - a.i)
            .map(({ entry, i }) => {
              const { x, turn } = restPose(i, layout)
              const facing = Math.cos(turn)
              return (
                <g key={entry.id} className={styles.record} style={{ transform: `translate(${x}px, ${window.cy}px)` }}>
                  <ellipse rx={layout.radius * facing} ry={layout.radius} fill={VINYL} className={styles.edge} />
                  <ellipse rx={layout.radius * facing * 0.48} ry={layout.radius * 0.48} fill={entry.colours[0]} />
                  <ellipse rx={layout.radius * facing * 0.17} ry={layout.radius * 0.17} fill="#0b2728" />
                </g>
              )
            })}
        </g>
      )}
      <Frame rect={lamps} fill="#0b2728" inset={2} />
    </svg>
  )
}
