"use client"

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

function CardArtwork({ rank, size }: { rank: Rank; size: "xs" | "sm" | "md" | "lg" }) {
  const iconSize = {
    xs: "size-4",
    sm: "size-5",
    md: "size-6 sm:size-7",
    lg: "size-9 sm:size-10",
  }[size]

  switch (rank) {
    case "A":
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className={`${iconSize} drop-shadow-[0_2px_4px_rgba(220,38,38,0.35)]`}
          aria-hidden="true"
        >
          {/* Stylized Ace Dagger & Spade */}
          <path
            d="M24 6L28 16L38 18L30 25L32 35L24 29L16 35L18 25L10 18L20 16L24 6Z"
            fill="currentColor"
            className="text-red-600 dark:text-red-500"
          />
          <circle cx="24" cy="24" r="3" fill="#ffffff" />
        </svg>
      )
    case "K":
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className={`${iconSize} drop-shadow-[0_2px_4px_rgba(234,179,8,0.35)]`}
          aria-hidden="true"
        >
          {/* King Crown */}
          <path
            d="M8 34H40V37C40 37.5523 39.5523 38 39 38H9C8.44772 38 8 37.5523 8 37V34Z"
            fill="currentColor"
            className="text-amber-500"
          />
          <path
            d="M10 32L8 16L18 24L24 12L30 24L40 16L38 32H10Z"
            fill="currentColor"
            className="text-amber-500 dark:text-amber-400"
          />
          <circle cx="8" cy="14" r="2.5" fill="#fef08a" />
          <circle cx="24" cy="10" r="3" fill="#fef08a" />
          <circle cx="40" cy="14" r="2.5" fill="#fef08a" />
        </svg>
      )
    case "Q":
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className={`${iconSize} drop-shadow-[0_2px_4px_rgba(236,72,153,0.35)]`}
          aria-hidden="true"
        >
          {/* Queen Tiara */}
          <path
            d="M10 34H38V37H10V34Z"
            fill="currentColor"
            className="text-rose-500"
          />
          <path
            d="M12 32L14 20L20 26L24 16L28 26L34 20L36 32H12Z"
            fill="currentColor"
            className="text-rose-500 dark:text-rose-400"
          />
          <circle cx="24" cy="22" r="3" fill="#ffe4e6" />
          <circle cx="14" cy="18" r="2" fill="#ffe4e6" />
          <circle cx="34" cy="18" r="2" fill="#ffe4e6" />
        </svg>
      )
    case "Joker":
      return (
        <svg
          viewBox="0 0 48 48"
          fill="none"
          className={`${iconSize} drop-shadow-[0_2px_8px_rgba(168,85,247,0.45)]`}
          aria-hidden="true"
        >
          {/* Joker Jester / Wild Star */}
          <path
            d="M24 4L28.5 15.5L40 16.5L31.5 24.5L34 36L24 29.5L14 36L16.5 24.5L8 16.5L19.5 15.5L24 4Z"
            fill="currentColor"
            className="text-purple-500 dark:text-purple-400"
          />
          <circle cx="24" cy="22" r="4.5" fill="#fbbf24" />
          <circle cx="24" cy="22" r="2" fill="#6d28d9" />
        </svg>
      )
  }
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
        className={`relative shrink-0 select-none overflow-hidden border border-amber-950/70 shadow-md ${styles.cardBackPattern} ${sizeClasses} ${className}`}
        style={{
          boxShadow: "0 4px 10px -2px rgba(0, 0, 0, 0.7), inset 0 0 0 1.5px #4a1d1b",
          ...style,
        }}
        aria-hidden="true"
      >
        <div className="absolute inset-1 rounded-[inherit] border border-amber-500/30 flex items-center justify-center">
          <div className="size-4 sm:size-5 rotate-45 rounded-sm border border-amber-500/40 bg-amber-950/90 flex items-center justify-center">
            <div className="size-1.5 rounded-full bg-amber-500/60" />
          </div>
        </div>
      </div>
    )
  }

  const isJoker = rank === "Joker"
  const rankColor = isJoker
    ? "text-purple-600 dark:text-purple-400"
    : rank === "A"
      ? "text-red-600 dark:text-red-500"
      : rank === "K"
        ? "text-amber-600 dark:text-amber-400"
        : "text-rose-600 dark:text-rose-400"

  const cardBackground = isJoker
    ? "bg-gradient-to-b from-purple-50 via-white to-purple-100/80 dark:from-zinc-900 dark:via-purple-950/30 dark:to-zinc-900"
    : "bg-gradient-to-b from-[#ffffff] via-[#fbf9f4] to-[#f4f0e6] dark:from-[#201d19] dark:via-[#191614] dark:to-[#12100f]"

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
      className={`group relative flex shrink-0 select-none flex-col justify-between border text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 ${cardBackground} ${borderClass} ${sizeClasses} ${disabled ? "cursor-default opacity-60" : "cursor-pointer"} ${className}`}
    >
      {/* Top Corner Index */}
      <div className="flex items-center justify-between leading-none">
        <span className={`font-mono font-black tracking-tight ${rankColor}`}>
          {isJoker ? "★" : rank}
        </span>
        {isJoker && (
          <span className="rounded-full bg-purple-500/20 px-1 text-[8px] font-bold text-purple-600 dark:text-purple-300">
            WILD
          </span>
        )}
      </div>

      {/* Center Artwork */}
      <div className="my-auto flex items-center justify-center py-0.5">
        <CardArtwork rank={rank} size={size} />
      </div>

      {/* Bottom Corner Label */}
      <div className="flex items-end justify-between leading-none">
        <span className="text-[8px] uppercase tracking-wider text-muted-foreground/70 font-semibold">
          {isJoker ? "JOKER" : rank === "A" ? "ÁT" : rank === "K" ? "VUA" : "HẬU"}
        </span>
        <span className={`font-mono font-black tracking-tight ${rankColor}`}>
          {isJoker ? "★" : rank}
        </span>
      </div>

      {/* Selected Indicator Badge */}
      {selected && (
        <div className="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-amber-400 text-[10px] font-black text-black shadow-md ring-1 ring-white/60">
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
