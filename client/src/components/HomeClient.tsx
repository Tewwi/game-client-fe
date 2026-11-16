"use client"

import { Music2Icon, RadioIcon, ZapIcon } from "lucide-react"
import { GameCard } from "@/components/home/GameCard"
import { SongGuessRoomsList } from "@/features/song-guess/SongGuessRoomsList"
import { games } from "@/games/registry"

export function HomeClient() {
  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6 lg:py-12">
        <section>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge-pill"><RadioIcon className="size-3 text-primary" /> Socket.IO Realtime</span>
            <span className="badge-pill"><ZapIcon className="size-3 text-primary" /> Chơi cùng bạn bè</span>
          </div>
          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">Chơi cùng bạn bè</h1>
              <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">Chọn Song Guess hoặc Liar Bar, tạo phòng và bắt đầu một trận realtime cùng bạn bè.</p>
            </div>
            <div className="flex shrink-0 items-center gap-3 rounded-xl border bg-card px-4 py-3">
              <span className="grid size-10 place-items-center rounded-lg border bg-elevated"><Music2Icon className="size-5 text-primary" /></span>
              <div><div className="label-mono">Chế độ</div><div className="text-sm font-semibold">2 game · Multiplayer</div></div>
            </div>
          </div>
        </section>
        <section id="games" className="mt-10 grid scroll-mt-20 gap-4 sm:grid-cols-2">
          {games.map((game) => <GameCard key={game.id} game={game} />)}
        </section>
        <section id="rooms" className="mt-12 scroll-mt-20 rounded-xl border bg-card p-5"><SongGuessRoomsList /></section>
      </div>
    </main>
  )
}
