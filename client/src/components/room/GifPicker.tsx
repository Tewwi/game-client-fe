"use client"

import { KeyboardEvent, useCallback, useEffect, useRef, useState } from "react"
import { ImagePlayIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export type GifResult = {
  id: string
  url: string
  preview: string
  width: number
  height: number
}

const PROBE_STORAGE_KEY = "uwu-gifs-enabled"
const PROBE_TTL_MS = 24 * 60 * 60_000

/**
 * Reads the cached probe result (true/false) written by probeGifsEnabled.
 * Returns null when there is no valid cached value.
 */
function readCachedProbe(): boolean | null {
  try {
    const raw = sessionStorage.getItem(PROBE_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { enabled: boolean; cachedAt: number }
    if (!parsed || Date.now() - parsed.cachedAt > PROBE_TTL_MS) return null
    return parsed.enabled
  } catch {
    return null
  }
}

/** Calls the GIF probe once per browser tab and remembers the outcome. */
async function probeGifsEnabled(apiBase: string): Promise<boolean> {
  const cached = apiBase === "/api/gifs" ? readCachedProbe() : null
  if (cached !== null) return cached
  try {
    const response = await fetch(`${apiBase}?q=hello`, { signal: AbortSignal.timeout(5_000) })
    const body = (await response.json()) as { gifs?: GifResult[] }
    const enabled = (body.gifs?.length ?? 0) > 0
    try {
      if (apiBase === "/api/gifs") sessionStorage.setItem(PROBE_STORAGE_KEY, JSON.stringify({ enabled, cachedAt: Date.now() }))
    } catch {
      // sessionStorage unavailable (e.g. privacy mode) — probe on every mount.
    }
    return enabled
  } catch {
    return false
  }
}

type GifPickerProps = {
  disabled?: boolean
  onSelect(url: string): void
  apiBase?: string
}

/**
 * GIF search picker: a small toggle button that opens a search panel above
 * the chat input. Results come from the server-side Giphy proxy (/api/gifs),
 * which returns an empty list when no GIPHY_API_KEY is configured — in that
 * case the toggle hides itself.
 */
export function GifPicker({ disabled = false, onSelect, apiBase = "/api/gifs" }: GifPickerProps) {
  const [open, setOpen] = useState(false)
  const [available, setAvailable] = useState(true)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<GifResult[]>([])
  const [loading, setLoading] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  // Probe whether the GIF service is configured, at most once per browser
  // tab (sessionStorage), so mounting the picker costs zero API calls after
  // the first time.
  useEffect(() => {
    let cancelled = false
    void probeGifsEnabled(apiBase).then((enabled) => {
      if (!cancelled) setAvailable(enabled)
    })
    return () => {
      cancelled = true
    }
  }, [apiBase])

  // Close on outside click.
  useEffect(() => {
    if (!open) return
    const handleClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handleClick)
    return () => document.removeEventListener("mousedown", handleClick)
  }, [open])

  const search = useCallback(async (term: string) => {
    const trimmed = term.trim()
    if (trimmed.length === 0) return
    setLoading(true)
    try {
      const response = await fetch(`${apiBase}?q=${encodeURIComponent(trimmed.slice(0, 100))}`)
      const body = (await response.json()) as { gifs?: GifResult[] }
      if ((body.gifs?.length ?? 0) === 0) {
        setResults([])
      } else {
        setResults(body.gifs ?? [])
      }
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [apiBase])

  // Search-as-you-type with a 500ms debounce, so a full query costs exactly
  // one request. The server cache makes repeats free anyway.
  useEffect(() => {
    const trimmed = query.trim()
    if (!open || trimmed.length < 3) return
    const timeout = setTimeout(() => void search(trimmed), 500)
    return () => clearTimeout(timeout)
  }, [query, open, search])

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return
    event.preventDefault()
    event.stopPropagation()
    void search(query)
  }

  if (!available) return null

  return (
    <div ref={rootRef} className="relative">
      <Button
        size="icon"
        type="button"
        variant="outline"
        disabled={disabled}
        aria-label="Gửi GIF"
        onClick={() => setOpen((current) => !current)}
      >
        <ImagePlayIcon />
      </Button>

      {open && (
        <div className="absolute bottom-full right-0 z-30 mb-2 w-80 rounded-lg border bg-popover p-3 shadow-lg">
          {/* A plain div, not a <form>: this panel lives inside the chat form
              and nested forms are illegal in HTML (they get dropped by the
              browser, causing hydration mismatches and full page reloads). */}
          <div className="mb-2 flex gap-2">
            <Input
              value={query}
              maxLength={100}
              placeholder="Tìm GIF…"
              className="h-9 text-sm"
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
            />
            <Button
              size="sm"
              type="button"
              disabled={loading || query.trim().length === 0}
              onClick={() => void search(query)}
            >
              Tìm
            </Button>
          </div>
          <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto">
            {results.map((gif) => (
              <button
                key={gif.id}
                type="button"
                className="overflow-hidden rounded-md bg-muted transition hover:opacity-80"
                onClick={() => {
                  onSelect(gif.url)
                  setOpen(false)
                  setResults([])
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gif.preview} alt="GIF" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
            {loading && (
              <div className="col-span-3 py-6 text-center text-sm text-muted-foreground">Đang tải…</div>
            )}
            {!loading && results.length === 0 && (
              <div className="col-span-3 py-6 text-center text-sm text-muted-foreground">
                Nhập từ khoá để tìm GIF
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
