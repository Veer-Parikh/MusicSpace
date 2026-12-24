'use client'

import { CODE_LENGTH } from '@musicspace/contracts'
import { useRouter } from 'next/navigation'
import { useId, useState } from 'react'
import { Key } from '@/components/Key.tsx'
import { tidyCode } from '@/lib/tidy-code.ts'
import styles from './CodeBox.module.css'

/** For people who have a code but didn't scan it. */
export function CodeBox() {
  const router = useRouter()
  const id = useId()
  const [text, setText] = useState('')
  const [problem, setProblem] = useState('')
  return (
    <form
      className={styles.box}
      onSubmit={(event) => {
        event.preventDefault()
        const code = tidyCode(text)
        if (code.length === CODE_LENGTH) router.push(`/j/${encodeURIComponent(code)}`)
        else setProblem(`Codes have ${CODE_LENGTH} letters and numbers.`)
      }}
    >
      <label htmlFor={id}>Have a code?</label>
      <input
        id={id}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          setProblem('')
        }}
        aria-describedby={`${id}-problem`}
        aria-invalid={Boolean(problem)}
        placeholder="------"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
      />
      <Key type="submit">Join</Key>
      <p id={`${id}-problem`} role="alert">
        {problem}
      </p>
    </form>
  )
}
