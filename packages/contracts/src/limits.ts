/** Numbers people run into. The server enforces them and the web app explains them. */
export const LIMITS = {
  spaceName: 60,
  personName: 24,
  passwordMin: 10,
  passwordMax: 128,
  searchQuery: 200,
  connectedPeople: 50,
  waitingSongs: 200,
  guestWaitingSongs: 5,
  guestSongSeconds: 15 * 60,
  /** How many finished songs a space lists. */
  playedSongs: 20,
  spacesPerHost: 50,
} as const

export const CODE_LENGTH = 6
/** No 0, O, 1, I or L, so a code can be read across a room. */
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
