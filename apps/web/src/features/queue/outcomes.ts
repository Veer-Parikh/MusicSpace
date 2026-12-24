import type { AddOutcome } from '@musicspace/contracts'

export const ADD_MESSAGES: Record<AddOutcome, string> = {
  added: 'Added to the queue.',
  voted: 'Already in the queue, so you voted for it.',
  'already-voted': 'Already in the queue, with your vote.',
}
