import { z } from 'zod'
import { CODE_ALPHABET, CODE_LENGTH, LIMITS } from './limits.ts'

const singleLine = (max: number, what: string) =>
  z
    .string()
    .transform((value) => value.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(1, `Enter ${what}.`).max(max, `Keep it to ${max} characters.`))

export const personNameSchema = singleLine(LIMITS.personName, 'a name')
export const spaceNameSchema = singleLine(LIMITS.spaceName, 'a name for the space')

/** Codes can be typed in any case, with spaces or dashes. */
export const spaceCodeSchema = z
  .string()
  .transform((value) => value.replace(/[\s-]/g, '').toUpperCase())
  .pipe(z.string().regex(new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`), 'Codes are 6 letters and numbers.'))

export const videoIdSchema = z.string().regex(/^[\w-]{11}$/, 'That is not a YouTube video.')
export const entryIdSchema = z.uuid()

export const createSpaceSchema = z.object({ name: spaceNameSchema })
export const renameSpaceSchema = z.object({ name: spaceNameSchema })
export const joinSpaceSchema = z.object({ name: personNameSchema })
export const addSongSchema = z.object({ videoId: videoIdSchema })
export const searchSchema = z.object({ q: z.string().trim().min(1, 'Type a song or paste a link.').max(LIMITS.searchQuery) })
/** Every request to move on names the song it is ending, so two of them can't skip twice. */
export const skipSchema = z.object({ endingEntryId: entryIdSchema })
export const playNowSchema = z.object({ entryId: entryIdSchema, endingEntryId: entryIdSchema.nullable() })

export const openSpaceSchema = z.object({ code: spaceCodeSchema })
export const startSpeakerSchema = z.object({
  kind: z.enum(['room', 'personal']),
  /** The same for as long as a page is open, so a page that reconnects is not taken for a second screen. */
  screenId: z.string().min(16).max(64),
  isVisible: z.boolean(),
  /** True when the page starts again by itself after losing its connection, and nobody pressed anything. */
  isResuming: z.boolean().default(false),
  /** The song this page's player has kept going since it last led, if it has. */
  playingEntryId: entryIdSchema.nullable().default(null),
})
export const visibilitySchema = z.object({ isVisible: z.boolean() })
export const speakerReportSchema = z.object({
  entryId: entryIdSchema,
  state: z.enum(['playing', 'paused', 'stalled']),
  positionSeconds: z.number().min(0).max(24 * 3600),
})
export const songEndedSchema = z.object({ entryId: entryIdSchema })
export const songFailedSchema = z.object({ entryId: entryIdSchema, code: z.number().int() })

export type SpeakerReport = z.infer<typeof speakerReportSchema>
export type StartSpeaker = z.input<typeof startSpeakerSchema>
export type SongFailed = z.infer<typeof songFailedSchema>
