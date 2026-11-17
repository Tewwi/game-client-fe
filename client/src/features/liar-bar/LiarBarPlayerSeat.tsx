"use client"

import { CrownIcon } from "lucide-react"
import type { PenaltyMode } from "./types"
import { LiarBarCard } from "./LiarBarCard"
import { LiarBarRouletteChamber } from "./LiarBarRouletteChamber"
import styles from "./liar-bar.module.css"

interface LiarBarPlayerSeatProps {
  player: {
    id: string
    seat: number
    alive: boolean
    lives: number
    chamber: number
    cardCount: number
  }
  member?: {
    id: string
    name: string
    seat: number | null
    ready: boolean
    online: boolean
    member: boolean
  }
  isViewer: boolean
  isHost: boolean
  isTurn: boolean
  penaltyMode: PenaltyMode
  isLoser?: boolean
  revealEliminated?: boolean
  className?: string
}

export function LiarBarPlayerSeat({
  player,
  member,
  isViewer,
  isHost,
  isTurn,
  penaltyMode,
  isLoser = false,
  revealEliminated = false,
  className = "",
}: LiarBarPlayerSeatProps) {
  const name = member?.name ?? "Người chơi"
  const isOnline = member?.online ?? true
  const initial = name.slice(0, 2).toUpperCase()

  // Fan rotation for opponent's cards
  const displayCount = Math.min(player.cardCount, 8)

  return (
    <div
      className={`${styles.playerSeat} relative flex min-w-0 flex-col items-center justify-between rounded-xl border p-3 transition-colors duration-300 ${
        isLoser
          ? `border-red-500 bg-red-950/50 ring-1 ring-red-500/80 shadow-[0_0_30px_rgba(239,68,68,0.7)] ${styles.damageShake}`
          : isTurn && player.alive
            ? "border-amber-400 bg-amber-500/15 shadow-[0_0_20px_rgba(245,158,11,0.3)] ring-1 ring-amber-400/50"
            : "border-white/10 bg-black/15"
      } ${!player.alive ? "opacity-60 saturate-50" : ""} ${className}`}
    >
      {/* Floating Damage / Blood Loss Indicator */}
      {isLoser && (
        <div
          className={`pointer-events-none absolute -top-4 z-40 flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 font-black text-xs text-white shadow-xl ring-2 ring-red-300 ${styles.damageFloat}`}
        >
          {penaltyMode === "three-lives" ? "💔 -1 MẠNG SỐNG!" : revealEliminated ? "💥 BỊ BẮN TRÚNG!" : "⚠️ BÓP CÒ PHẠT!"}
        </div>
      )}

      {/* Player Pill (Avatar + Name + Status) */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative shrink-0">
            <div
              className={`flex size-8 sm:size-9 items-center justify-center rounded-full font-bold text-xs uppercase transition-all ${
                isLoser
                  ? "bg-red-600 text-white ring-2 ring-red-400 animate-pulse"
                  : isTurn && player.alive
                    ? `bg-amber-400 text-black ring-2 ring-amber-400 ${styles.pulseTurn}`
                    : "bg-white/10 text-white border border-white/20"
              }`}
            >
              {initial}
            </div>

            {/* Online indicator */}
            <span
              className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border border-black ${
                isOnline ? "bg-emerald-500" : "bg-white/30"
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <span className="truncate font-semibold text-xs sm:text-sm text-white">
                {name}
              </span>
              {isViewer && (
                <span className="rounded bg-primary/30 px-1 text-[9px] font-bold text-primary-foreground border border-primary/40">
                  BẠN
                </span>
              )}
              {isHost && (
                <span
                  className="flex items-center gap-0.5 rounded bg-amber-500/30 px-1 text-[9px] font-bold text-amber-300 border border-amber-500/40"
                  title="Chủ phòng"
                >
                  <CrownIcon className="size-2" /> HOST
                </span>
              )}
            </div>

            {/* Lives / Chamber meter */}
            <div className="mt-0.5">
              <LiarBarRouletteChamber
                mode={penaltyMode}
                chamber={player.chamber}
                lives={player.lives}
                alive={player.alive}
                compact
              />
            </div>
          </div>
        </div>

        {/* Turn indicator badge or card count */}
        {isLoser ? (
          <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white animate-pulse shadow-sm">
            Chịu phạt
          </span>
        ) : isTurn && player.alive ? (
          <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-black animate-pulse shadow-sm">
            Đang đánh
          </span>
        ) : (
          <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-200/80">
            {player.alive ? `${player.cardCount} lá` : "Loại"}
          </span>
        )}
      </div>

      {/* Opponent's Hand Fan of Face-Down Cards (Held in hand) */}
      <div className={`${styles.opponentHand} my-1.5 flex h-14 w-full items-center justify-center overflow-visible`}>
        {player.alive ? (
          <div className="flex items-center justify-center -space-x-3 sm:-space-x-4 overflow-visible py-1">
            {Array.from({ length: displayCount }).map((_, i) => {
              const center = (displayCount - 1) / 2
              const offset = i - center
              const rot = offset * 4
              const translateY = Math.abs(offset) * 1.5

              return (
                <div
                  key={i}
                  className="transition-transform duration-200 hover:-translate-y-1"
                  style={{
                    transform: `translateY(${translateY}px) rotate(${rot}deg)`,
                    zIndex: 10 + i,
                  }}
                >
                  <LiarBarCard faceDown size="xs" />
                </div>
              )
            })}
          </div>
        ) : (
          <span className="text-xs font-semibold text-destructive">Đã bị loại</span>
        )}
      </div>

      {/* Eliminated Stamp overlay */}
      {!player.alive && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            className={`border border-destructive/80 px-2.5 py-0.5 font-black text-[11px] uppercase tracking-widest text-destructive bg-destructive/15 rounded backdrop-blur-xs ${styles.stampIn}`}
          >
            BỊ LOẠI
          </div>
        </div>
      )}
    </div>
  )
}
