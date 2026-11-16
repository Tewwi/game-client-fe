"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { searchChatGifs, type ChatGif } from "@/features/song-guess/chat-api"

type ChatGifPickerProps = { disabled: boolean; onSelect: (url: string) => Promise<boolean> }

export function ChatGifPicker({ disabled, onSelect }: ChatGifPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [gifs, setGifs] = useState<ChatGif[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [sending, setSending] = useState(false)

  const select = async (url: string) => {
    setSending(true)
    try {
      if (await onSelect(url)) setOpen(false)
    } finally {
      setSending(false)
    }
  }

  useEffect(() => {
    if (!open || !query.trim()) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setLoading(true)
      setError(false)
      void searchChatGifs(query, controller.signal).then((results) => {
        setGifs(results)
      }, () => {
        if (!controller.signal.aborted) setError(true)
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, query])

  return (
    <div className="relative">
      <Button type="button" variant="outline" size="sm" disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>GIF</Button>
      {open ? (
        <div className="absolute bottom-full right-0 z-20 mb-2 w-[min(20rem,80vw)] rounded-lg border bg-card p-3 shadow-lg">
          <div className="mb-2 flex gap-2">
            <Input aria-label="Tìm GIF" placeholder="Tìm GIF" value={query} maxLength={100} onChange={(event) => { setQuery(event.target.value); setGifs([]); setLoading(false); setError(false) }} />
            <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Đóng</Button>
          </div>
          {loading ? <p className="text-sm text-muted-foreground">Đang tìm…</p> : null}
          {error ? <p className="text-sm text-destructive">Không tìm được GIF. Hãy thử lại.</p> : null}
          {!loading && !error && query.trim() && gifs.length === 0 ? <p className="text-sm text-muted-foreground">Không có GIF phù hợp.</p> : null}
          <div className="grid max-h-64 grid-cols-3 gap-2 overflow-y-auto">
            {gifs.map((gif) => (
              <button key={gif.id} type="button" disabled={sending} className="overflow-hidden rounded border focus-visible:ring-2 focus-visible:ring-primary" aria-label={`Gửi GIF ${gif.title || gif.id}`} onClick={() => void select(gif.url)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={gif.previewUrl} alt={gif.title || "GIF"} loading="lazy" className="aspect-square w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
