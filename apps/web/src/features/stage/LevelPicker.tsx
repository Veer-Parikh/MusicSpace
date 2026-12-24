import styles from '../session/SpaceMenu.module.css'
import type { LevelChoice } from './JukeboxView.tsx'

const CHOICES: readonly { value: LevelChoice; label: string }[] = [
  { value: 'auto', label: 'Full' },
  { value: 'light', label: 'Light' },
  { value: 'flat', label: 'Drawing, no 3D' },
]

export function LevelPicker({ value, onChange }: { value: LevelChoice; onChange(value: LevelChoice): void }) {
  return (
    <fieldset className={styles.section}>
      <legend className="sr-only">Jukebox detail</legend>
      <h3 aria-hidden="true">Jukebox detail</h3>
      <div className={styles.choice}>
        {CHOICES.map((choice) => (
          <label key={choice.value}>
            <input type="radio" name="level" checked={value === choice.value} onChange={() => onChange(choice.value)} />
            {choice.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
