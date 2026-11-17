import Link from "next/link"
import { ArrowRightIcon, DicesIcon, Music2Icon, ShipIcon } from "lucide-react"
import type { Game } from "@/games/registry"

export function GameCard({ game }: { game: Game }) {
  return (
    <Link href={`/game/${game.id}`} className={`game-cabinet game-cabinet--${game.icon} group flex flex-col overflow-hidden`}>
      <div className="cabinet-art" aria-hidden="true">
        {game.icon === "cards" ? (
          <div className="cabinet-deck"><span>Q<span>♠</span></span><span>K<span>♣</span></span><span>A<span>♥</span></span></div>
        ) : game.icon === "ship" ? (
          <div className="cabinet-fleet">
            <span className="cabinet-radar-ring" />
            <span className="cabinet-radar-cross" />
            <span className="cabinet-ship-icon"><ShipIcon /></span>
          </div>
        ) : (
          <div className="cabinet-player"><span className="cabinet-speaker" /><span className="cabinet-record"><Music2Icon /></span><span className="cabinet-speaker" /><span className="cabinet-player-controls"><i /><i /><i /></span></div>
        )}
        <span className="cabinet-art-caption">{game.icon === "cards" ? "Liar Bar" : game.icon === "ship" ? "Battleship" : "Song Guess"}</span>
      </div>
      <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3">
        <span className="badge-pill">
          {game.icon === "cards" ? (
            <DicesIcon className="size-3.5 text-primary" />
          ) : game.icon === "ship" ? (
            <ShipIcon className="size-3.5 text-primary" />
          ) : (
            <Music2Icon className="size-3.5 text-primary" />
          )}
          {game.badge}
        </span>
        <span className="label-mono pt-1">{game.tag}</span>
      </div>
      <div className="px-6 pb-5">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{game.name}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{game.description}</p>
      </div>
      <div className="cabinet-stats grid grid-cols-3 gap-2 mx-6">
        {game.stats.map((stat) => <div key={stat.label} className="stat-chip"><span className="stat-chip-value truncate">{stat.value}</span><span className="stat-chip-label">{stat.label}</span></div>)}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 px-6 pt-5 pb-6">
        <span className="text-xs text-muted-foreground">Tạo phòng hoặc tham gia cùng bạn bè</span>
        <span className="cabinet-play inline-flex items-center gap-2 text-sm font-semibold">Chơi ngay <ArrowRightIcon className="size-4" /></span>
      </div>
    </Link>
  )
}
