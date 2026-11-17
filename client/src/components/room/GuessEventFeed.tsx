"use client"

import { formatPoints } from "@/lib/format"

/** Structural shape shared by the song/food score events. */
export type GuessScoreEvent = {
  id: string
  roundNumber: number
  participantName: string
  isCorrect: boolean
  points: number
  matched?: number
  total?: number
  comboApplied?: boolean
}

type GuessEventFeedProps = {
  events: GuessScoreEvent[]
  className?: string
}

/** Live scoring feed: who answered, how much they earned. */
export function GuessEventFeed({ events, className }: GuessEventFeedProps) {
  const recent = [...events].slice(-30).reverse()

  return (
    <section className={`event-panel grid gap-2 rounded-lg border bg-card p-4 ${className ?? ""}`}>
      <p className="label-mono text-micro">REALTIME FEED</p>

      {recent.length === 0 ? (
        <p className="text-xs text-muted-foreground">Chưa có ai trả lời trong round này.</p>
      ) : (
        <ul className="max-h-64 space-y-1.5 overflow-y-auto">
          {recent.map((event) => (
            <li
              key={event.id}
              className={`flex items-start justify-between gap-2 rounded px-2 py-1 text-xs ${
                event.comboApplied ? "bg-warning/15" : ""
              }`}
            >
              <span className="min-w-0 text-muted-foreground">
                <span className="font-medium text-card-foreground">{event.participantName}</span>{" "}
                {event.isCorrect
                  ? "vừa đón đúng"
                  : typeof event.matched === "number" && typeof event.total === "number"
                    ? `gần như đúng ${event.matched}/${event.total} từ`
                    : "vừa trả lời chưa đúng"}
              </span>
              <span
                className={`shrink-0 tabular-nums ${event.points > 0 ? "text-success" : "text-muted-foreground"}`}
              >
                +{formatPoints(event.points)}đ
                {event.comboApplied ? <span className="text-warning"> ×1.45</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
