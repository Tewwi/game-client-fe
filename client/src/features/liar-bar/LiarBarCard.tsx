import type { Rank } from "./types"

export function LiarBarCard({
  rank,
  selected,
  disabled,
  onClick,
}: {
  rank: Rank
  selected: boolean
  disabled: boolean
  onClick(): void
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Lá ${rank}`}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-28 w-20 shrink-0 flex-col justify-between rounded-lg border-2 p-2 text-left shadow-sm transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-36 sm:w-24 ${selected ? "-translate-y-2 border-primary bg-primary/15" : "border-border bg-card hover:-translate-y-1"} disabled:cursor-default disabled:opacity-60`}
    >
      <span className="text-xl font-bold">{rank === "Joker" ? "★" : rank}</span>
      <span className="text-right text-xs font-semibold">
        {rank === "Joker" ? "JOKER" : rank}
      </span>
    </button>
  )
}
