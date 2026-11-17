"use client"

import { ArrowLeftIcon, DicesIcon, FlagIcon, LucideIcon, Music2Icon } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"

export type EntryStat = {
  icon: LucideIcon
  label: string
  value: string
}

type GameEntryHeaderProps = {
  badges: string[]
  kicker: string
  title: string
  description: string
  stats?: EntryStat[]
}

export function GameEntryHeader({ badges, kicker, title, description, stats = [] }: GameEntryHeaderProps) {
  const router = useRouter()

  return (
    <header className="entry-header space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" size="sm" className="gap-2" onClick={() => router.push("/")}>
          <ArrowLeftIcon className="size-4" />
          Quay lại Hub
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          {badges.map((badge, index) => (
            <span key={badge} className="badge-pill">
              {index === 0 ? title === "Liar Bar" ? <DicesIcon className="size-3 text-primary" /> : <Music2Icon className="size-3 text-primary" /> : <span className="dot-live" />}
              {badge}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-3xl">
          <div className="label-mono flex items-center gap-2">
            <FlagIcon className="size-3 text-primary" />
            {kicker}
          </div>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight text-balance sm:text-5xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">{description}</p>
        </div>

        {stats.length > 0 ? (
          <div className="flex shrink-0 flex-wrap gap-3">
            {stats.map((stat) => (
              <div key={stat.label} className="entry-stat flex min-w-40 items-center gap-3 rounded-xl border bg-card px-4 py-3">
                <span className="grid size-9 place-items-center rounded-lg border bg-elevated">
                  <stat.icon className="size-4 text-primary" />
                </span>
                <div>
                  <div className="label-mono">{stat.label}</div>
                  <div className="text-sm font-semibold">{stat.value}</div>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </header>
  )
}
