import type { ReactNode } from "react"

type GameEntryLayoutProps = {
  sidebar: ReactNode
  children: ReactNode
}

export function GameEntryLayout({ sidebar, children }: GameEntryLayoutProps) {
  return (
    <div className="entry-layout mt-4 grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0">{children}</div>
      <div className="space-y-4 lg:sticky lg:top-[5.5rem]">{sidebar}</div>
    </div>
  )
}
