"use client"

import { HeartIcon, SkullIcon } from "lucide-react"
import type { PenaltyMode } from "./types"

interface LiarBarRouletteChamberProps {
  mode: PenaltyMode
  chamber?: number
  lives?: number
  alive?: boolean
  compact?: boolean
}

export function LiarBarRouletteChamber({
  mode,
  chamber = 0,
  lives = 3,
  alive = true,
  compact = false,
}: LiarBarRouletteChamberProps) {
  if (!alive) {
    return (
      <div className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
        <SkullIcon className="size-4 shrink-0" />
        <span>Đã bị loại</span>
      </div>
    )
  }

  if (mode === "three-lives") {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1">
          {[1, 2, 3].map((heartIndex) => {
            const hasLife = heartIndex <= lives
            return (
              <HeartIcon
                key={heartIndex}
                className={`transition-all duration-300 ${
                  compact ? "size-3.5" : "size-4"
                } ${
                  hasLife
                    ? "fill-red-500 text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.5)] scale-100"
                    : "fill-transparent text-muted-foreground/30 scale-90"
                }`}
              />
            )
          })}
        </div>
        {!compact && (
          <span className="text-xs font-medium text-muted-foreground">
            {lives}/3 mạng
          </span>
        )}
      </div>
    )
  }

  // Roulette Mode: 6-chamber cylinder
  // chamber is the count of shots taken (e.g. 0 to 6)
  const totalChambers = 6
  const shotsTaken = Math.min(Math.max(chamber, 0), totalChambers)
  const remainingChambers = Math.max(totalChambers - shotsTaken, 1)

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <div className="flex items-center gap-1">
          {Array.from({ length: totalChambers }).map((_, index) => {
            const isSpent = index < shotsTaken
            const isNext = index === shotsTaken

            return (
              <div
                key={index}
                title={
                  isSpent
                    ? `Khoang ${index + 1}: Đã bóp cò (Sống)`
                    : isNext
                      ? `Khoang ${index + 1}: Lần thử tiếp theo`
                      : `Khoang ${index + 1}: Chưa nổ`
                }
                className={`relative rounded-full border transition-all ${
                  compact ? "size-2.5" : "size-3 sm:size-3.5"
                } ${
                  isSpent
                    ? "border-emerald-500/40 bg-emerald-500/20"
                    : isNext
                      ? "border-amber-500 bg-amber-500/40 ring-2 ring-amber-400/60 animate-pulse"
                      : "border-border bg-muted/40"
                }`}
              >
                {isSpent && (
                  <div className="absolute inset-0.5 rounded-full bg-emerald-500/80" />
                )}
              </div>
            )
          })}
        </div>
        <span
          className={`font-mono text-xs font-medium ${
            shotsTaken >= 4 ? "text-red-500 font-bold" : "text-muted-foreground"
          }`}
        >
          {compact ? `${shotsTaken}/6` : `${shotsTaken}/6 (1/${remainingChambers})`}
        </span>
      </div>
    </div>
  )
}

