import Link from "next/link"
import { ArrowRightIcon, DicesIcon, Music2Icon } from "lucide-react"
import type { Game } from "@/games/registry"

export function GameCard({ game }: { game: Game }) {
  return (
    <Link href={`/game/${game.id}`} className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-colors hover:border-primary/40">
      <div className="flex items-start justify-between gap-3 p-5 pb-3">
        <span className="badge-pill">{game.icon === "cards" ? <DicesIcon className="size-3.5 text-primary" /> : <Music2Icon className="size-3.5 text-primary" />}{game.badge}</span>
        <span className="label-mono pt-1">{game.tag}</span>
      </div>
      <div className="px-5 pb-4">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">{game.name}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{game.description}</p>
      </div>
      <div className="grid grid-cols-3 gap-2 px-5">
        {game.stats.map((stat) => <div key={stat.label} className="stat-chip"><span className="stat-chip-value truncate">{stat.value}</span><span className="stat-chip-label">{stat.label}</span></div>)}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-5">
        <span className="text-xs text-muted-foreground">Tạo phòng hoặc tham gia cùng bạn bè</span>
        <span className="inline-flex items-center gap-1.5 rounded-md border bg-elevated px-3 py-1.5 text-sm font-medium transition-colors group-hover:border-primary/50 group-hover:text-primary">Chơi ngay <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" /></span>
      </div>
    </Link>
  )
}
