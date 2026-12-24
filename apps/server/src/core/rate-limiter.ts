import { AppError } from './errors.ts'

interface Allowance {
  tokens: number
  at: number
}

/** Lets each key act `limit` times per `windowMs`, refilling steadily. Kept in memory: there is one server process. */
export class RateLimiter {
  #allowances = new Map<string, Allowance>()
  readonly #limit: number
  readonly #windowMs: number
  readonly #now: () => number

  constructor(limit: number, windowMs: number, now: () => number = Date.now) {
    this.#limit = limit
    this.#windowMs = windowMs
    this.#now = now
  }

  /** Throws `too-many-requests` when the key has used up its allowance. */
  take(key: string): void {
    const now = this.#now()
    const { tokens, at } = this.#allowances.get(key) ?? { tokens: this.#limit, at: now }
    const refilled = Math.min(this.#limit, tokens + ((now - at) / this.#windowMs) * this.#limit)
    if (refilled < 1) throw new AppError('too-many-requests')
    this.#allowances.set(key, { tokens: refilled - 1, at: now })
  }

  /** Forgets keys that have a full allowance again. */
  sweep(): void {
    const now = this.#now()
    for (const [key, { at }] of this.#allowances) if (now - at > this.#windowMs) this.#allowances.delete(key)
  }
}
