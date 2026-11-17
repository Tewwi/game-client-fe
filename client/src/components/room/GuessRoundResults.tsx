"use client"

import { CheckIcon, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { formatPoints } from "@/lib/format"

/** Structural shape shared by the song/food round results. */
export type GuessRoundResult = {
  participantId: string
  participantName: string
  answer: string
  isCorrect: boolean
  points: number
  matched?: number
  total?: number
  comboApplied?: boolean
}

type GuessRoundResultsProps = {
  roundNumber: number
  results: GuessRoundResult[]
  viewerId: string | null
  /** "current" highlights the just-finished round; past rounds render subdued. */
  variant?: "current" | "past"
  /** Correct answer (full display name) — shown once the round is over. */
  answerTitle?: string
  /** Correct answer — clean title (used as the thumbnail/answer tooltip). */
  answerSubtitle?: string
  /** Thumbnail of the correct answer. */
  resourceUrl?: string | null
  comboLabel?: string
}

/**
 * Per-round answers table. Rendered only during the round-reveal phase —
 * the server populates the results list at the moment a round ends, so the
 * data is frozen for that round and refreshed once per round.
 * Pass `answerTitle`/`resourceUrl` to also show the correct answer.
 */
export function GuessRoundResults({
  roundNumber,
  results,
  viewerId,
  variant = "current",
  answerTitle,
  answerSubtitle,
  resourceUrl,
  comboLabel = "×1.45",
}: GuessRoundResultsProps) {
  const entries = results ?? []

  return (
    <section
      className={cn(
        "round-results grid min-w-0 gap-3 overflow-hidden rounded-lg border p-4",
        variant === "past" ? "border-border bg-muted/20" : "bg-card"
      )}
    >
      <div className="flex min-w-0 items-center justify-between gap-2">
        <span className="label-mono shrink-0 text-micro">ROUND {roundNumber}</span>
        <span className="label-mono min-w-0 truncate text-micro">{entries.length} LƯỢT TRẢ LỜI</span>
      </div>

      {answerTitle ? (
        <div className="flex min-w-0 items-center gap-3 rounded-md border bg-background/60 p-2">
          {resourceUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={resourceUrl} alt="" className="h-12 w-16 shrink-0 rounded object-cover" />
          ) : null}
          <div className="min-w-0 flex-1">
            <p className="label-mono text-micro">ĐÁP ÁN</p>
            <p className="truncate text-sm font-semibold" title={answerSubtitle ?? answerTitle}>
              {answerTitle}
            </p>
          </div>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">Không có ai trả lời round này.</p>
      ) : (
        <ol className="space-y-1">
          {entries.map((result, index) => (
            <li
              key={result.participantId}
              className={cn(
                "flex items-center justify-between gap-2 rounded px-2 py-1.5 text-sm",
                result.participantId === viewerId && "bg-primary/10 font-medium"
              )}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="label-mono w-6 shrink-0 !text-[10px] tabular-nums">#{index + 1}</span>
                {result.isCorrect ? (
                  <CheckIcon className="size-3.5 shrink-0 text-success" aria-label="Đúng" />
                ) : (
                  <XIcon className="size-3.5 shrink-0 text-destructive" aria-label="Sai" />
                )}
                <span className="min-w-0 flex-1 truncate" title={result.participantName}>
                  {result.participantName}
                </span>
              </span>
              <span className="flex min-w-0 shrink items-center gap-2">
                <span className="min-w-0 max-w-32 truncate text-xs text-muted-foreground" title={result.answer}>
                  {result.answer}
                </span>
                <span className="shrink-0 whitespace-nowrap text-xs tabular-nums">
                  {result.comboApplied ? <span className="text-primary">{comboLabel} </span> : null}
                  +{formatPoints(result.points)}đ
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
