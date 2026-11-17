"use client"

import { DicesIcon, Music2Icon, UsersIcon } from "lucide-react"
import { GameCard } from "@/components/home/GameCard"
import { SongGuessRoomsList } from "@/features/song-guess/SongGuessRoomsList"
import { games } from "@/games/registry"

export function HomeClient() {
  return (
    <main className="arcade-home min-h-svh text-foreground">
      <div className="mx-auto w-full max-w-[84rem] px-4 py-8 sm:px-6 lg:py-12">
        <section className="hub-welcome">
          <div className="max-w-3xl">
            <span className="hub-invitation"><UsersIcon className="size-4" /> Hội bạn đã sẵn sàng chưa?</span>
            <h1 className="hub-title">Một phòng chơi.<br />Cả hội chung vui.</h1>
            <p className="hub-description">Đoán một bài nhạc quen. Thử một ván đấu trí. Chọn game, mở phòng và rủ hội bạn vào chơi.</p>
          </div>
          <div className="hub-emblem" aria-hidden="true">
            <span className="hub-emblem-music"><Music2Icon /></span>
            <span className="hub-emblem-dice"><DicesIcon /></span>
          </div>
        </section>
        <section id="games" aria-label="Chọn game" className="hub-games grid scroll-mt-20 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => <GameCard key={game.id} game={game} />)}
        </section>
        <div id="rooms" className="hub-rooms scroll-mt-20"><SongGuessRoomsList /></div>
      </div>
    </main>
  )
}
