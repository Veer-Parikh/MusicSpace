import type { Entry } from '@musicspace/contracts'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { TitleStrip } from './TitleStrip.tsx'

const entry = (overrides: Partial<Entry>): Entry => ({
  id: 'e1',
  videoId: 'v1',
  title: 'Night Bus',
  channel: 'Channel',
  thumbnailUrl: '',
  durationSeconds: 200,
  colours: ['#111111', '#222222'],
  addedBy: null,
  addedAt: 0,
  status: 'waiting',
  voterIds: [],
  finishedAt: null,
  ...overrides,
})
const noop = () => undefined

test('shows the title exactly as given, in smaller type when it is long', () => {
  const title = `  (Official Video) तेरे बिना 🎧 — ${'very long '.repeat(12)}`
  render(<TitleStrip entry={entry({ title })} addedByName="Asha" hasVoted={false} onVote={noop} size="stage" />)
  const node = screen.getByTestId('strip-title')
  expect(node.textContent).toBe(title)
  expect(node).toHaveAttribute('data-long', 'true')
})

test('the vote button says what it does and its state', async () => {
  const onVote = vi.fn()
  render(<TitleStrip entry={entry({ voterIds: ['a', 'b'] })} addedByName={null} hasVoted onVote={onVote} size="remote" />)
  const button = screen.getByRole('button', { name: 'Vote for Night Bus, 2 votes' })
  expect(button).toHaveAttribute('aria-pressed', 'true')
  await userEvent.click(button)
  expect(onVote).toHaveBeenCalledOnce()
})

test('host controls only appear when they are given', () => {
  const { rerender } = render(<TitleStrip entry={entry({})} addedByName="Asha" hasVoted={false} onVote={noop} size="stage" />)
  expect(screen.queryByRole('button', { name: /play night bus now/i })).toBeNull()
  rerender(<TitleStrip entry={entry({})} addedByName="Asha" hasVoted={false} onVote={noop} onPlayNow={noop} onRemove={noop} size="stage" />)
  expect(screen.getByRole('button', { name: 'Play now: Night Bus' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Remove Night Bus' })).toBeVisible()
})
