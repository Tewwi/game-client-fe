"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { getYoutubeId } from "@/shared/catalog"

type MediaStatus = "idle" | "ready" | "playing" | "blocked" | "ended"

/**
 * Audio-only YouTube playback via a hidden iframe + IFrame API.
 * The iframe stays in the DOM (tiny, transparent, off-screen) so audio
 * keeps playing while all visuals are hidden.
 */
export function useYoutubeAudio(videoUrl: string | null, paused = false, startPercent = 0, playbackElapsedMs = 0) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<unknown>(null)
  const readyRef = useRef(false)
  const pendingPlayRef = useRef(!paused)
  const pausedRef = useRef(paused)
  const [status, setStatus] = useState<MediaStatus>("idle")

  const loadApi = useCallback(() => {
    if (typeof window === "undefined") return Promise.resolve()
    const w = window as typeof window & { YT?: { Player: new (el: HTMLElement, opts: unknown) => unknown }; onYouTubeIframeAPIReady?: () => void }
    if (w.YT?.Player) return Promise.resolve()

    return new Promise<void>((resolve) => {
      const previous = w.onYouTubeIframeAPIReady
      w.onYouTubeIframeAPIReady = () => {
        previous?.()
        resolve()
      }
      if (!document.querySelector("script[data-youtube-api]")) {
        const script = document.createElement("script")
        script.src = "https://www.youtube.com/iframe_api"
        script.dataset.youtubeApi = "true"
        document.head.appendChild(script)
      }
    })
  }, [])

  // Keep the latest paused flag accessible inside player callbacks.
  useEffect(() => {
    pausedRef.current = paused
    if (paused) {
      pendingPlayRef.current = false
      const player = playerRef.current as { pauseVideo?: () => void } | null
      try {
        if (readyRef.current) player?.pauseVideo?.()
      } catch {
        // ignore
      }
    } else {
      pendingPlayRef.current = true
      const player = playerRef.current as { playVideo?: () => void } | null
      try {
        if (readyRef.current) player?.playVideo?.()
      } catch {
        // ignore
      }
    }
  }, [paused])

  useEffect(() => {
    let cancelled = false
    let blockedTimer: NodeJS.Timeout | null = null

    if (!videoUrl || !containerRef.current) return

    pendingPlayRef.current = !pausedRef.current
    readyRef.current = false
    setStatus("idle")

    const observer = new MutationObserver(() => {
      const iframe = containerRef.current?.querySelector("iframe")
      if (iframe) {
        iframe.setAttribute("allow", "autoplay; encrypted-media")
        observer.disconnect()
      }
    })
    observer.observe(containerRef.current, { childList: true, subtree: true })

    void loadApi().then(() => {
      if (cancelled || !containerRef.current) return
      const videoId = getYoutubeId(videoUrl)
      const host = document.createElement("div")
      containerRef.current.replaceChildren(host)

      const w = window as typeof window & { YT?: { Player: new (el: HTMLElement, opts: Record<string, unknown>) => { playVideo(): void; seekTo(seconds: number, allowSeekAhead: boolean): void; getDuration(): number; destroy(): void } } }
      if (!w.YT?.Player) return

      let positioned = false
      const seekToStartPercent = (player: { seekTo(seconds: number, allowSeekAhead: boolean): void; getDuration(): number }) => {
        try {
          const duration = player.getDuration()
          if (duration > 0) {
            player.seekTo(Math.min(duration, (duration * startPercent) / 100 + playbackElapsedMs / 1000), true)
            positioned = true
          }
        } catch {
          // ignore seek errors
        }
      }

      playerRef.current = new w.YT.Player(host, {
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
        events: {
          onReady: () => {
            if (cancelled) return
            readyRef.current = true
            setStatus("ready")
            const player = playerRef.current as { playVideo?: () => void; seekTo?: (s: number, a: boolean) => void; getDuration?: () => number } | null
            if (player) seekToStartPercent(player as { seekTo(s: number, a: boolean): void; getDuration(): number })
            if (pendingPlayRef.current && !pausedRef.current) {
              try {
                player?.playVideo?.()
              } catch {
                setStatus("blocked")
              }

              // If browser silently blocks autoplay without throwing,
              // state won't become playing (1). Show fallback play button after 2.5s.
              blockedTimer = setTimeout(() => {
                if (cancelled) return
                setStatus((prev) => (prev === "ready" || prev === "idle" ? "blocked" : prev))
              }, 2500)
            }
          },
          onStateChange: (event: { data: number }) => {
            if (cancelled) return
            // 1 = playing
            if (event.data === 1) {
              if (!positioned) seekToStartPercent(playerRef.current as { seekTo(seconds: number, allowSeekAhead: boolean): void; getDuration(): number })
              if (blockedTimer) clearTimeout(blockedTimer)
              setStatus("playing")
            } else if (event.data === 0) {
              setStatus("ended")
            }
          },
          onError: () => {
            if (!cancelled) setStatus("blocked")
          },
        },
      })
    })

    return () => {
      cancelled = true
      if (blockedTimer) clearTimeout(blockedTimer)
      observer.disconnect()
      const player = playerRef.current as { destroy?: () => void } | null
      try {
        player?.destroy?.()
      } catch {
        // ignore teardown errors
      }
      playerRef.current = null
      readyRef.current = false
    }
  }, [videoUrl, loadApi, startPercent, playbackElapsedMs])

  const play = useCallback(() => {
    const player = playerRef.current as { playVideo?: () => void } | null
    pendingPlayRef.current = true
    if (!readyRef.current) return
    try {
      player?.playVideo?.()
    } catch {
      pendingPlayRef.current = true
      setStatus("blocked")
    }
  }, [])

  const pause = useCallback(() => {
    const player = playerRef.current as { pauseVideo?: () => void } | null
    pendingPlayRef.current = false
    if (!readyRef.current) return
    try {
      player?.pauseVideo?.()
    } catch {
      // ignore
    }
  }, [])

  return { containerRef, status, play, pause }
}
