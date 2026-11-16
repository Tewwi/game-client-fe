"use client"

import Image from "next/image"
import type { Rank } from "./types"
import styles from "./liar-bar.module.css"

export interface LiarBarCardProps {
  rank?: Rank
  selected?: boolean
  disabled?: boolean
  onClick?: () => void
  faceDown?: boolean
  size?: "xs" | "sm" | "md" | "lg"
  isTarget?: boolean
  revealStatus?: "match" | "bluff" | null
  animationDelay?: string
  style?: React.CSSProperties
  className?: string
}

const cardImages: Record<Rank, string> = {
  A: "/cards/ace_of_spades.png",
  K: "/cards/king_of_spades.png",
  Q: "/cards/queen_of_spades.png",
  Joker: "/cards/joker.png",
}

export function LiarBarCard({
  rank = "A",
  selected = false,
  disabled = false,
  onClick,
  faceDown = false,
  size = "md",
  isTarget = false,
  revealStatus = null,
  animationDelay,
  style,
  className = "",
}: LiarBarCardProps) {
  // Proportioned compact playing card sizes
  const sizeClasses = {
    xs: "w-8 h-12 text-[9px] rounded p-1",
    sm: "w-11 h-16 text-[10px] rounded-lg p-1.5",
    md: "w-14 h-22 sm:w-16 sm:h-25 text-xs rounded-xl p-1.5 sm:p-2",
    lg: "w-20 h-28 sm:w-24 sm:h-34 text-sm rounded-xl p-2 sm:p-2.5",
  }[size]

  if (faceDown) {
    return (
      <div
        className={`relative shrink-0 select-none overflow-hidden border border-amber-950/70 bg-white shadow-md ${sizeClasses} ${className}`}
        style={{
          boxShadow: "0 4px 10px -2px rgba(0, 0, 0, 0.7), inset 0 0 0 1.5px #4a1d1b",
          ...style,
        }}
        aria-hidden="true"
      >
        <Image
          src="/cards/card_back_1.png"
          alt=""
          fill
          unoptimized
          loading="eager"
          draggable={false}
          className="pointer-events-none select-none rounded-[inherit] object-contain"
        />
      </div>
    )
  }

  const borderClass = selected
    ? "border-amber-400 ring-2 ring-amber-400/90 shadow-[0_0_16px_rgba(245,158,11,0.6)]"
    : isTarget
      ? "border-amber-500 ring-2 ring-amber-400/50 shadow-[0_0_14px_rgba(245,158,11,0.4)]"
      : revealStatus === "match"
        ? "border-emerald-500 ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(16,185,129,0.45)]"
        : revealStatus === "bluff"
          ? "border-red-500 ring-2 ring-red-500 shadow-[0_0_14px_rgba(239,68,68,0.55)]"
          : "border-amber-900/20 dark:border-amber-500/20 shadow-md hover:border-amber-500/60"

  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Lá ${rank}`}
      disabled={disabled}
      onClick={onClick}
      style={{ animationDelay, ...style }}
      className={`group relative flex shrink-0 select-none flex-col justify-between border text-left ${styles.cardSurface} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 bg-white ${borderClass} ${sizeClasses} ${disabled ? "cursor-default opacity-60" : "cursor-pointer"} ${className}`}
    >
      <Image
        src={cardImages[rank]}
        alt=""
        fill
        unoptimized
        loading="eager"
        draggable={false}
        className="pointer-events-none select-none rounded-[inherit] object-contain"
      />

      {/* Selected Indicator Badge */}
      {selected && (
        <div className={`absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-black shadow-md ring-1 ring-white/60 ${styles.selectedBadge}`}>
          ✓
        </div>
      )}

      {/* Reveal Status Banner */}
      {revealStatus && (
        <div
          className={`absolute inset-x-0 bottom-0 py-0.5 text-center text-[9px] font-black uppercase tracking-wider rounded-b-[inherit] ${
            revealStatus === "match"
              ? "bg-emerald-600 text-white"
              : "bg-red-600 text-white animate-pulse"
          }`}
        >
          {revealStatus === "match" ? "Hợp Lệ" : "Lừa"}
        </div>
      )}
    </button>
  )
}
