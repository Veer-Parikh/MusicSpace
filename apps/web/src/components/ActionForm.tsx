'use client'

import { useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { messageOf } from '@/lib/request.ts'
import { Key } from './Key.tsx'

interface ActionFormProps {
  /** Gets the fields by name. Whatever it throws is shown to the person. */
  onSubmit(fields: Record<string, string>): Promise<void>
  submit: string
  busy: string
  className?: string
  children: ReactNode
  /** Small print or links under the button. */
  after?: ReactNode
}

/** A form with one button, which waits while it works and explains what went wrong. */
export function ActionForm({ onSubmit, submit, busy, className = '', children, after }: ActionFormProps) {
  // A transition stays pending until the page it leads to is there, so the button can't be pressed again on the way.
  const [isBusy, startWork] = useTransition()
  const [problem, setProblem] = useState('')
  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const fields = Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value)]))
    setProblem('')
    startWork(async () => {
      try {
        await onSubmit(fields)
      } catch (error) {
        setProblem(messageOf(error))
      }
    })
  }
  return (
    <form onSubmit={send} className={`flex flex-col gap-5 ${className}`}>
      {children}
      <p role="alert" className="text-lg font-medium text-lamp empty:hidden">
        {problem}
      </p>
      <Key type="submit" tone="lamp" disabled={isBusy}>
        {isBusy ? busy : submit}
      </Key>
      {after}
    </form>
  )
}
