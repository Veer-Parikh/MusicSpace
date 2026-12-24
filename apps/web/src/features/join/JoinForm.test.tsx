import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { JoinForm } from './JoinForm.tsx'

const router = { replace: vi.fn(), push: vi.fn() }
vi.mock('next/navigation', () => ({ useRouter: () => router }))
afterEach(() => void vi.unstubAllGlobals())

const answer = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })))

test('a host who is signed out finds the way back in', async () => {
  answer(200, { code: 'ABCDEF', name: 'Friday', isMember: false, isHost: false })
  render(<JoinForm code="ABCDEF" />)
  expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login?next=%2Fj%2FABCDEF')
})

test('without a connection it offers to try again', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('offline'))))
  render(<JoinForm code="ABCDEF" />)
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible()
  expect(screen.queryByText(/can’t join/)).toBeNull()
})

test('someone who was removed is told so, with nothing to try again', async () => {
  answer(403, { error: { code: 'removed-from-space', message: 'The host has removed you from this space.' } })
  render(<JoinForm code="ABCDEF" />)
  expect(await screen.findByRole('heading', { name: 'You can’t join this space' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull()
})
