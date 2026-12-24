import type { Entry } from '@musicspace/contracts'

/** Stands in for the video where there isn't one: the demo, and before the host starts the music. */
export function TitleCard({ entry }: { entry: Entry }) {
  return (
    <div className="grid h-full place-items-center bg-[#0a0b0b]" data-testid="title-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={entry.thumbnailUrl} alt="" className="h-full w-full object-contain" />
    </div>
  )
}
