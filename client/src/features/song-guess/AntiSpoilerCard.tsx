"use client"

import { useEffect, useState } from "react"


type AntiSpoilerCardProps = {
  /** Thumbnail being progressively revealed — null hides the artwork. */
  thumbnailUrl: string | null
  startedAt?: number
  deadlineAt?: number
  /** Force 100% reveal (e.g. during roundReveal). */
  revealed?: boolean
  className?: string
}

/** Cover-art reveal panel: stays blurred/clipped until the round clock runs out. */
export function AntiSpoilerCard({
  thumbnailUrl,
  startedAt,
  deadlineAt,
  revealed = false,
  className = "",
}: AntiSpoilerCardProps) {
  const [now, setNow] = useState(() => Date.now())

  const total = Math.max(1, (deadlineAt ?? 0) - (startedAt ?? 0))
  const progress = !thumbnailUrl
    ? 0
    : revealed
      ? 1
      : startedAt && deadlineAt
        ? Math.min(1, Math.max(0, (now - startedAt) / total))
        : 0
  const revealPercent = Math.round(progress * 100)
  const blurPx = Math.max(0, 16 * (1 - progress))
  const brightness = 0.4 + 0.6 * progress

  useEffect(() => {
    if (revealed || !thumbnailUrl || !startedAt || !deadlineAt) return
    const interval = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(interval)
  }, [revealed, thumbnailUrl, startedAt, deadlineAt])

  return (
    <section className={`spoiler-panel grid gap-3 rounded-lg border bg-card p-4 ${className}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="badge-pill">
          <span className="label-mono text-micro !text-inherit">ANTI-SPOILER {revealPercent}%</span>
        </span>
        <span className="label-mono text-micro">ẨN ĐÁP ÁN</span>
      </div>

      <div
        className="relative w-full select-none overflow-hidden rounded-md border bg-background"
        onContextMenu={(event) => event.preventDefault()}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none aspect-video w-full bg-cover bg-center transition-all duration-300"
          draggable={false}
          onDragStart={(event) => event.preventDefault()}
          style={
            thumbnailUrl
              ? {
                  backgroundImage: `url("${thumbnailUrl}")`,
                  filter: `blur(${blurPx}px) brightness(${brightness})`,
                  clipPath: `inset(0 ${(100 - revealPercent) / 2}% 0 ${(100 - revealPercent) / 2}%)`,
                }
              : { background: "var(--muted)" }
          }
        />
        {thumbnailUrl ? (
          <span className="pointer-events-none absolute bottom-1 right-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] tabular-nums text-white">
            {revealPercent}%
          </span>
        ) : (
          <span className="absolute inset-0 grid place-items-center px-4 text-center text-sm text-muted-foreground">
            Server chưa cung cấp ảnh cho vòng này.
          </span>
        )}
      </div>

      {/* <div className="space-y-1.5">
        <p className="text-sm font-medium">Mở khóa ảnh bìa: {revealPercent}%</p>
        <p className="text-xs text-muted-foreground">
          {thumbnailUrl
            ? `Ảnh sẽ rõ dần khi hết ${secondsLeft} giây.`
            : "Ảnh bìa bị ẩn trong round này."}
        </p>
        <Progress value={revealPercent} />
      </div> */}
    </section>
  )
}
