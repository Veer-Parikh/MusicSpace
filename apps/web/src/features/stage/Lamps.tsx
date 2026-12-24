import { initialsOf, type Member } from '@musicspace/contracts'
import { LAMP_PITCH_PX, LAMP_SIZE_PX, lampCapacity } from '@musicspace/jukebox/logic'
import type { CSSProperties } from 'react'
import type { VotePulse } from '../queue/types.ts'
import styles from './Lamps.module.css'

interface LampsProps {
  members: readonly Member[]
  panelWidth: number
  lastVote: VotePulse | null
  /** In the 3D jukebox the bulbs are part of the scene and only the initials are drawn here. */
  bulbs: boolean
}

export function Lamps({ members, panelWidth, lastVote, bulbs }: LampsProps) {
  const present = members.filter((m) => m.isConnected)
  const shown = present.slice(0, lampCapacity(panelWidth))
  const pitch = { '--pitch': `${LAMP_PITCH_PX}px`, '--size': `${LAMP_SIZE_PX}px` } as CSSProperties
  return (
    <div className={styles.row} style={pitch} data-bulbs={bulbs}>
      <h2 className="sr-only">{present.length === 1 ? '1 person here' : `${present.length} people here`}</h2>
      <ul>
        {shown.map((member) => {
          const flash = lastVote?.memberId === member.id ? lastVote.count : 0
          return (
            <li key={`${member.id}-${flash}`} style={{ '--glow': member.colour } as CSSProperties} data-flash={flash > 0} title={member.name}>
              <span aria-hidden="true">{initialsOf(member.name)}</span>
              <span className="sr-only">{member.name}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
