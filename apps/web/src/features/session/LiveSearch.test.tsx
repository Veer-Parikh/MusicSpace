import type { AddOutcome, Song } from '@musicspace/contracts'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { LiveSearch } from './LiveSearch.tsx'
import type { SpaceSession } from './space-session.ts'

const song = (videoId: string, title: string): Song => ({
  videoId,
  title,
  channel: 'Diner Tapes',
  thumbnailUrl: 'about:blank',
  durationSeconds: 180,
  isLive: false,
})

function setUp() {
  let finishAdding = (_outcome: AddOutcome) => {}
  const session = {
    api: { search: vi.fn(async () => ({ songs: [song('v1', 'Loose Change')] })) },
    add: vi.fn(() => new Promise<AddOutcome>((resolve) => (finishAdding = resolve))),
  }
  render(<LiveSearch session={session as unknown as SpaceSession} isHost={false} />)
  return { session, finishAdding: () => act(async () => finishAdding('added')) }
}

test('clears the box once a song is added', async () => {
  const { finishAdding } = setUp()
  await userEvent.type(screen.getByRole('searchbox'), 'diner{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: 'Add Loose Change' }))
  await finishAdding()
  expect(screen.getByRole('searchbox')).toHaveValue('')
  expect(screen.queryByText('Loose Change')).toBeNull()
  expect(screen.getByRole('status')).toHaveTextContent('Added to the queue.')
})

test('keeps what is typed while a song is still being added', async () => {
  const { session, finishAdding } = setUp()
  const box = screen.getByRole('searchbox')
  await userEvent.type(box, 'diner{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: 'Add Loose Change' }))
  await userEvent.clear(box)
  await userEvent.type(box, 'static{Enter}')
  await finishAdding()
  expect(box).toHaveValue('static')
  expect(session.api.search).toHaveBeenLastCalledWith('static')
  expect(screen.getByText('Loose Change')).toBeVisible()
})
