import type { AddSongResponse, OwnSpace, SearchResponse, SpaceSummary } from '@musicspace/contracts'
import { request } from '@/lib/request.ts'

/** Every request about one space. */
export const spaceApi = (code: string) => {
  const base = `/api/spaces/${encodeURIComponent(code)}`
  const playback = (action: string, body: unknown = {}) => request<undefined>('POST', `${base}/playback/${action}`, body)
  return {
    summary: () => request<SpaceSummary>('GET', base),
    join: (name: string) => request<undefined>('POST', `${base}/join`, { name }),
    leave: () => request<undefined>('POST', `${base}/leave`),
    rename: (name: string) => request<undefined>('PATCH', base, { name }),
    delete: () => request<undefined>('DELETE', base),
    keepQueue: () => request<undefined>('POST', `${base}/keep`),
    clearQueue: () => request<undefined>('POST', `${base}/clear`),
    removeMember: (memberId: string) => request<undefined>('DELETE', `${base}/members/${memberId}`),
    search: (text: string) => request<SearchResponse>('GET', `${base}/search?${new URLSearchParams({ q: text })}`),
    add: (videoId: string) => request<AddSongResponse>('POST', `${base}/entries`, { videoId }),
    remove: (entryId: string) => request<undefined>('DELETE', `${base}/entries/${entryId}`),
    setVote: (entryId: string, wanted: boolean) => request<undefined>(wanted ? 'PUT' : 'DELETE', `${base}/entries/${entryId}/vote`),
    skip: (endingEntryId: string) => playback('skip', { endingEntryId }),
    playNow: (entryId: string, endingEntryId: string | null) => playback('play-now', { entryId, endingEntryId }),
    pause: () => playback('pause'),
    resume: () => playback('resume'),
    carryOnWithoutRoom: () => playback('without-room'),
  }
}
export type SpaceApi = ReturnType<typeof spaceApi>

export const createSpace = (name: string) => request<{ code: string }>('POST', '/api/spaces', { name })
export const listOwnSpaces = async () => (await request<{ spaces: OwnSpace[] }>('GET', '/api/spaces')).spaces
