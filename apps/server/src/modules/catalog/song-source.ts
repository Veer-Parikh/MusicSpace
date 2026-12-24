import type { Song } from '@musicspace/contracts'

/** Where song details come from. YouTube in real use, made-up songs in tests. */
export interface SongSource {
  readonly canSearch: boolean
  /** Details of the videos that can be played here. Others are left out. */
  details(videoIds: readonly string[]): Promise<Song[]>
  search(query: string): Promise<Song[]>
  /** The artwork's bytes, or null if it can't be had. */
  artwork(url: string): Promise<Uint8Array | null>
}
