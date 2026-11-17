"use client"

import type { ParticipantSnapshot } from "@/shared/types"

import { cn } from "@/lib/utils"
import { initialsOf } from "@/lib/format"

type GuessLeaderboardProps = {
  participants: Omit<ParticipantSnapshot, "hasVoted">[]
  viewerId: string | null
}

/** Room standings for the guess games: rank, avatar, badges and score. */
export function GuessLeaderboard({ participants, viewerId }: GuessLeaderboardProps) {
  const sorted = [...participants].sort((a, b) => {
    const scoreDiff = (b.score ?? 0) - (a.score ?? 0)
    if (scoreDiff !== 0) return scoreDiff
    return (b.correctAnswers ?? 0) - (a.correctAnswers ?? 0)
  })

  if (sorted.length === 0) {
    return <p className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">Chưa có ai trong phòng.</p>
  }

  const visible = sorted.length ? sorted : []
  const showScroll = true

  return (
    <div className={cn("leaderboard space-y-1", showScroll && "max-h-[160px] overflow-y-auto")}>
      {visible.map((participant, index) => {
        const isViewer = participant.id === viewerId
        return (
          <li
            key={participant.id}
            className={cn(
              "flex items-center gap-3 rounded-md border border-transparent px-2 py-2",
              isViewer && "border-primary/35 bg-primary/10"
            )}
          >
            <span className="label-mono w-7 shrink-0 text-micro tabular-nums">#{index + 1}</span>

            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-md border bg-elevated text-[11px] font-semibold",
                isViewer && "border-primary/50 text-primary"
              )}
              aria-hidden="true"
            >
              {initialsOf(participant.name)}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate text-sm font-medium">{participant.name}</span>
                {participant.isHost ? (
                  <span className="badge-pill shrink-0 !px-1.5 !py-0">
                    <span className="label-mono !text-[9px] !text-inherit">HOST</span>
                  </span>
                ) : null}
                {isViewer ? (
                  <span className="badge-pill shrink-0 border-primary/45 !px-1.5 !py-0">
                    <span className="label-mono !text-[9px] !text-primary">BẠN</span>
                  </span>
                ) : null}
                {!participant.isOnline ? (
                  <span className="label-mono shrink-0 !text-[9px] !text-destructive">OFF</span>
                ) : null}
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                {participant.correctAnswers ?? 0} câu đúng
              </span>
            </span>

            <span className="shrink-0 text-sm font-semibold tabular-nums">
              {(participant.score ?? 0).toLocaleString("en-US")}đ
            </span>
          </li>
        )
      })}
    </div>
  )
}
