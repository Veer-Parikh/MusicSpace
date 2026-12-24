import type { Trouble } from '@musicspace/contracts'
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import type { LiveSpace, SpaceSession } from './space-session.ts'
import { SpaceNotice } from './SpaceNotice.tsx'

const show = (trouble: Trouble | null, live: object = {}) =>
  render(<SpaceNotice live={{ clock: { trouble, state: 'playing', lead: null }, queue: [], isHost: true, ...live } as unknown as LiveSpace} isConnected session={{ api: {} } as SpaceSession} />)

test('a fault in how the site is set up does not send the host to check the connection', () => {
  show('player-setup')
  expect(screen.getByText('YouTube is refusing to play videos here')).toBeVisible()
  expect(screen.queryByText(/connection/)).toBeNull()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('a player that cannot load on this screen does', () => {
  show('player-missing')
  expect(screen.getByText(/Check the connection/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
})

test('while the big screen reconnects the music is still playing, so phones say nothing', () => {
  const { container } = show(null, { queue: [{}] })
  expect(container).toBeEmptyDOMElement()
  show(null, { queue: [{}], clock: { trouble: null, state: 'idle', lead: null } })
  expect(screen.getByText('Nothing is playing this yet')).toBeVisible()
})
