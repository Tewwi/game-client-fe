"use client"

import { useEffect, useState, type ReactNode } from "react"

import { ZapIcon } from "lucide-react"

import { COMBO_STREAK_THRESHOLD, comboMultiplierFor, computePoints } from "@/shared/song-guess"

import { formatPoints } from "@/lib/format"
import { cn } from "@/lib/utils"

type ScoreHintCardProps = {
  answerTimeSeconds: number
  startedAt?: number
  deadlineAt?: number
  /** Consecutive correct answers, counted including the current round. */
  streak?: number
  /** Whether the combo streak mechanic is enabled for this room. */
  comboStreakEnabled?: boolean
  /** True once the viewer locked in an answer (or the round is over). */
  disabled: boolean
  className?: string
  /** Round reveal data to show results */
  reveal?: {
    roundNumber: number
    songName: string
    resourceUrl?: string | null
    results: { participantId: string; points: number }[]
    viewerId: string | null
    viewerPoints?: number
    viewerCorrect?: boolean
  } | null
  /** The answer input — passed in so each game renders its own field. */
  children: ReactNode
}

/** Answer panel with the live combo multiplier and the remaining round time. */
export function ScoreHintCard({
  answerTimeSeconds,
  startedAt,
  deadlineAt,
  streak = 0,
  comboStreakEnabled = true,
  disabled,
  className = "",
  reveal,
  children,
}: ScoreHintCardProps) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (disabled || !deadlineAt) return
    const interval = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(interval)
  }, [disabled, deadlineAt])

  const remainingMs = deadlineAt ? Math.max(0, deadlineAt - now) : 0
  const multiplier = comboStreakEnabled ? comboMultiplierFor(streak) : 1
  const points =
    disabled || !deadlineAt || !startedAt
      ? 0
      : Math.round(computePoints(remainingMs, answerTimeSeconds * 1000) * multiplier)

  return (
    <section
      className={cn(
        "answer-panel grid gap-3 rounded-lg border bg-card p-4 transition-all duration-200",
        disabled ? "cursor-not-allowed opacity-70 border-border" : "border-primary/35",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            "badge-pill gap-1.5 transition-colors duration-200",
            comboStreakEnabled && multiplier > 1 ? "border-primary/50 bg-primary/5" : "border-primary/30"
          )}
        >
          <ZapIcon className={cn("size-3 transition-colors duration-200", comboStreakEnabled && multiplier > 1 ? "text-primary" : "text-muted-foreground")} />
          <span className={cn("label-mono text-micro transition-colors duration-200", comboStreakEnabled && multiplier > 1 ? "!text-primary" : "text-muted-foreground")}>
            {comboStreakEnabled
              ? streak === COMBO_STREAK_THRESHOLD - 1
                ? "CÒN 1 CÂU NỮA ĐỂ ×1.45!"
                : multiplier > 1
                  ? `× ${multiplier.toFixed(2)} COMBO ĐANG TỐI ƯU`
                  : `× ${multiplier.toFixed(2)} COMBO`
              : "KHÔNG COMBO"}
          </span>
        </span>
        <span
          className={cn(
            "label-mono text-micro transition-colors duration-200",
            disabled ? "text-muted-foreground" : "text-primary"
          )}
        >
          {disabled ? "ĐÃ GỬI LỜI" : "ĐANG MỞ"}
        </span>
      </div>

      <div className="flex items-baseline gap-1">
        <span className="text-sm text-muted-foreground">Trả lời ngay bây giờ:</span>
        <span className="text-lg font-semibold text-primary tabular-nums">+{formatPoints(points)} điểm</span>
      </div>

      {comboStreakEnabled && (
        <p className="text-tiny text-muted-foreground">
          Trả lời đúng 3 câu liên tiếp để nhân 1.45 điểm.
        </p>
      )}

      {reveal && (
        <section
          className={cn(
            "relative mt-2 overflow-hidden rounded-md border border-warning/20 bg-warning/5 p-3",
            "transition-all duration-200 ease-out will-change-[transform,opacity]",
            "animate-in fade-in slide-in-from-bottom-1"
          )}
        >
          <div className="absolute inset-0 -z-10 opacity-50 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-warning/20 via-transparent to-transparent" />
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2">
              {reveal.resourceUrl && (
                <img
                  src={reveal.resourceUrl}
                  alt=""
                  className="h-10 w-10 shrink-0 rounded-md object-cover ring-1 ring-warning/20"
                />
              )}
              <div className="min-w-0">
                <p className="label-mono text-micro !text-warning">ROUND {reveal.roundNumber} VỪA KẾT THÚC</p>
                <p className="truncate text-sm font-semibold text-warning" title={reveal.songName}>
                  {reveal.songName}
                </p>
              </div>
            </div>
            <div className="shrink-0 text-left sm:text-right">
              <p className="text-xs text-muted-foreground">
                {reveal.viewerId
                  ? reveal.viewerPoints && reveal.viewerPoints > 0
                    ? `+${formatPoints(reveal.viewerPoints)}đ`
                    : "Đã trả lời"
                  : "Chưa trả lời"}
              </p>
            </div>
          </div>
        </section>
      )}

      {children}
    </section>
  )
}
