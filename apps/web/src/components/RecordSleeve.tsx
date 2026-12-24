import styles from './Page.module.css'

/** The paper sleeve slides off a little as the visitor starts filling in the form. */
export function RecordSleeve() {
  return (
    <svg className={styles.sleeve} viewBox="0 0 500 400" aria-hidden="true" focusable="false">
      <g className={styles.record}>
        <circle cx="278" cy="200" r="167" fill="#111519" stroke="#090c0c" strokeWidth="4" />
        {Array.from({ length: 28 }, (_, i) => (
          <circle key={i} cx="278" cy="200" r={160 - i * 3.5} stroke={i % 7 === 0 ? '#414849' : '#2a2d30'} fill="none" />
        ))}
        <path d="M278 200L408 103A162 162 0 0 1 436 164Z" fill="#fff" opacity=".09" />
        <circle cx="278" cy="200" r="57" fill="#b3202a" />
        <path d="M221 200a57 57 0 0 0 114 0" fill="#ffc46b" />
        <circle cx="278" cy="200" r="6" fill="#12383a" />
      </g>
      <path d="M18 24H370V179Q340 200 370 221V376H18Z" fill="#f3efe2" />
      <path d="M34 40H354V151H34Z" fill="#b3202a" />
      <text x="47" y="111" fill="#f3efe2" fontSize="49" fontFamily="var(--font-badge)">MusicSpace</text>
      <g fill="none" stroke="#f3efe2" strokeWidth="3">
        <path d="M280 87H340M280 96H340M280 105H340" />
      </g>
      <path d="M34 162H354V360H34Z" fill="#ffc46b" />
      <circle cx="265" cy="249" r="65" fill="#c1352a" />
      <path d="M34 360V162H105C181 162 175 284 266 284H354V360Z" fill="#12383a" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path key={i} d={`M34 ${175 + i * 12}H98C171 ${175 + i * 12} 168 ${296 + i * 12} 265 ${296 + i * 12}H354`} fill="none" stroke="#f3efe2" strokeWidth="5" />
      ))}
      <text x="48" y="340" fill="#f3efe2" fontSize="20" fontFamily="var(--font-strip)" fontWeight="700">45 RPM</text>
      <path d="M19 26V374" stroke="#c9bfaa" strokeWidth="4" />
    </svg>
  )
}
