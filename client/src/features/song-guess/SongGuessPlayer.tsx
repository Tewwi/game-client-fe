"use client"

import { useEffect, useState } from "react"

import { HeadphonesIcon, Loader2Icon, PlayIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"

import { WaveformBars } from "./WaveformBars"
import { useYoutubeAudio } from "./use-youtube-audio"

type SongGuessPlayerProps = {
  mediaUrl: string | null
  paused?: boolean
  /** Start playback at N percent of the video duration (default 40%). */
  startPercent?: number
  playbackElapsedMs?: number
  /** Length of the listening window, shown on the card. */
  answerTimeSeconds?: number
  /** Keep the answer input focused while the clip plays. */
  autoFocus?: boolean
  onAutoFocusChange?(value: boolean): void
  /** Hide the audio card visually unless autoplay is blocked by the browser. */
  hiddenUnlessBlocked?: boolean
  className?: string
}

/** Audio card: playback status, quick-focus switch and the decorative waveform. */
export function SongGuessPlayer({
  mediaUrl,
  paused = false,
  startPercent = 40,
  playbackElapsedMs = 0,
  answerTimeSeconds = 15,
  autoFocus = false,
  onAutoFocusChange,
  hiddenUnlessBlocked = false,
  className = "",
}: SongGuessPlayerProps) {
  const [initialPlaybackElapsed] = useState(playbackElapsedMs)
  const { containerRef, status, play } = useYoutubeAudio(mediaUrl, paused, startPercent, initialPlaybackElapsed)

  const statusText =
    status === "playing"
      ? `Đang phát đoạn nhạc ${answerTimeSeconds}s...`
      : status === "blocked"
        ? "Trình duyệt chặn tự phát — nhấn để nghe"
        : status === "ended"
          ? "Đoạn nhạc đã kết thúc"
          : "Đang tải và phát nhạc…"

  // Chrome's media controls show the tab title next to the playback entry.
  // Setting a friendly title makes the entry read as the app instead of a raw URL.
  // (The iframe's own Media Session cannot be hidden or overridden from here.)
  useEffect(() => {
    const previousTitle = document.title
    if (status === "playing") {
      document.title = "🎵 Song Guess — đang phát nhạc"
    }
    return () => {
      document.title = previousTitle
    }
  }, [status])

  const audioHost = (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute size-px overflow-hidden opacity-0"
      style={{ left: "-9999px", position: "absolute" }}
    />
  )

  if (hiddenUnlessBlocked) {
    if (status !== "blocked") {
      return (
        <div className="hidden" aria-hidden="true">
          {audioHost}
        </div>
      )
    }

    return (
      <section className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 ${className}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-elevated">
            <HeadphonesIcon className="size-4 text-muted-foreground" />
          </span>
          <p className="truncate text-sm font-medium">{statusText}</p>
        </div>
        <Button size="sm" onClick={play}>
          <PlayIcon className="size-4" />
          Phát âm thanh
        </Button>
        {audioHost}
      </section>
    )
  }

  return (
    <section className={`grid gap-4 rounded-lg border bg-card p-4 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md border bg-elevated">
            <HeadphonesIcon
              className={`size-5 transition-all duration-300 ${status === "playing" ? "text-primary" : "text-muted-foreground"}`}
            />
          </span>
          <div className="min-w-0">
            <p className="label-mono !text-[10px] !text-primary">AUDIO STREAM ACTIVE</p>
            <p className="mt-1 truncate text-sm font-medium">{statusText}</p>
            {status === "playing" ? (
              <p className="mt-0.5 text-xs text-muted-foreground">Hãy đoán tên bài hát!</p>
            ) : null}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Đoán tên bài hát ngay</span>
          <Switch
            size="sm"
            checked={autoFocus}
            onCheckedChange={(checked) => onAutoFocusChange?.(checked === true)}
            aria-label="Toggle auto focus on the answer input"
          />
        </label>
      </div>

      <WaveformBars active={status === "playing"} />

      {status === "blocked" ? (
        <Button size="lg" className="h-11 w-full" onClick={play}>
          <PlayIcon className="!size-5" />
          Phát âm thanh
        </Button>
      ) : status !== "playing" && status !== "ended" ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2Icon className="size-4 animate-spin" />
          <span>Tự động phát…</span>
        </div>
      ) : null}

      {/* Hidden audio-only iframe host: kept in DOM but invisible */}
      {audioHost}
    </section>
  )
}
