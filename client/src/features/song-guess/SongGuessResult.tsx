"use client"

import { RotateCcwIcon, TrophyIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { GuessRoundResults } from "@/components/room/GuessRoundResults"
import { formatPoints } from "@/lib/format"
import type { SongGuessSnapshot } from "./types"

type SongGuessResultProps = {
  snapshot: SongGuessSnapshot
  canRematch: boolean
  onRematch(): void
}

/** Final standings from the latest server snapshot. */
export function SongGuessResult({ snapshot, canRematch, onRematch }: SongGuessResultProps) {
  const sorted = [...snapshot.participants].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
  const winner = sorted[0]

  return (
    <section className="game-result mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:px-6">
      <header className="grid gap-2 rounded-lg border border-warning/40 bg-warning/10 p-6 text-center">
        <TrophyIcon className="mx-auto size-10 text-warning" />
        <p className="label-mono text-micro !text-warning">TRÒ CHƠI KẾT THÚC</p>
        <h1 className="text-2xl font-semibold">Kết thúc!</h1>
        {winner ? (
          <p className="text-sm text-muted-foreground">
            Người thắng: <span className="font-semibold text-foreground">{winner.name}</span> với{" "}
            <span className="font-semibold tabular-nums">{formatPoints(winner.score ?? 0)}đ</span>
          </p>
        ) : null}
      </header>

      <ol className="space-y-1">
        {sorted.map((participant, index) => (
          <li
            key={participant.id}
            className="flex items-center justify-between gap-3 rounded-lg border bg-card px-3 py-2.5 text-sm"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="label-mono w-6 text-micro tabular-nums">#{index + 1}</span>
              <span className="truncate font-medium">{participant.name}</span>
            </span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              <span className="font-semibold text-foreground">{formatPoints(participant.score ?? 0)}đ</span>
              {" · "}
              {participant.correctAnswers ?? 0} đúng
            </span>
          </li>
        ))}
      </ol>

      {snapshot.reveal ? (
        <GuessRoundResults
          roundNumber={snapshot.reveal.roundNumber}
          results={snapshot.reveal.results.map((result) => ({ ...result, isCorrect: result.correct }))}
          viewerId={snapshot.viewer?.id ?? null}
          answerTitle={snapshot.reveal.displayName}
          answerSubtitle={snapshot.reveal.songName}
          resourceUrl={snapshot.reveal.resourceUrl}
          comboLabel="Combo"
        />
      ) : null}

      {canRematch ? (
        <div className="flex justify-center">
          <Button onClick={onRematch}>
            <RotateCcwIcon />
            Chơi lại
          </Button>
        </div>
      ) : null}
    </section>
  )
}
