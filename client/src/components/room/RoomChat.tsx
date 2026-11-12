"use client"

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from "react"
import { SendIcon } from "lucide-react"
import { toast } from "sonner"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import type { SystemNote } from "@/components/room/system-notes"
import type { Ack, ChatMessage } from "@/shared/types"
import { GifPicker } from "./GifPicker"

type RoomChatProps = {
  messages: ChatMessage[]
  systemNotes?: SystemNote[]
  viewerId: string
  connected: boolean
  disabled?: boolean
  onSend(text: string): Promise<Ack<ChatMessage>>
  onSendGif(url: string): Promise<Ack<ChatMessage>>
  gifApiBase?: string
}

type ChatItem =
  | ({ kind: "message" } & ChatMessage)
  | ({ kind: "system" } & SystemNote)

export function RoomChat({
  messages,
  systemNotes = [],
  viewerId,
  connected,
  disabled = false,
  onSend,
  onSendGif,
  gifApiBase,
}: RoomChatProps) {
  const scrollRootRef = useRef<HTMLDivElement>(null)
  const stickToBottomRef = useRef(true)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const trimmedText = useMemo(() => text.trim(), [text])
  const sendDisabled = disabled || sending || trimmedText.length === 0
  const items = useMemo<ChatItem[]>(() => {
    const merged: ChatItem[] = [
      ...messages.map((message): ChatItem => ({ kind: "message", ...message })),
      ...systemNotes.map((note): ChatItem => ({ kind: "system", ...note })),
    ]
    return merged.sort((a, b) => a.sentAt - b.sentAt)
  }, [messages, systemNotes])

  const submit = async () => {
    if (sendDisabled) return

    // Queue the draft while disconnected: the message is sent automatically
    // once the connection is restored (retrying via the same command).
    if (!connected) {
      toast.info("Đang mất kết nối, tin nhắn sẽ được gửi khi kết nối lại")
      return
    }

    setSending(true)
    const result = await onSend(trimmedText)
    setSending(false)

    if (result.ok) {
      setText("")
      stickToBottomRef.current = true
      return
    }

    const message =
      result.error === "RATE_LIMITED"
        ? "Bạn đang gửi quá nhanh"
        : result.error === "CHAT_DISABLED"
          ? "Chat đã tắt ở màn kết quả"
          : result.error === "DISCONNECTED" || result.error === "TIMEOUT"
            ? "Mất kết nối phòng"
            : "Không gửi được tin nhắn"
    toast.error(message)
  }

  // Auto-send the queued draft once the connection is restored.
  const sentQueuedDraftRef = useRef(false)
  useEffect(() => {
    if (!connected) {
      sentQueuedDraftRef.current = false
      return
    }
    if (sentQueuedDraftRef.current) return
    if (!trimmedText || disabled) return
    sentQueuedDraftRef.current = true
    const draft = trimmedText

    // Defer state updates out of the effect body to avoid cascading renders.
    const timeout = setTimeout(() => {
      setText("")
      setSending(true)
      void onSend(draft).then((result) => {
        setSending(false)
        if (result.ok) {
          stickToBottomRef.current = true
          return
        }
        // Put the draft back so the user can retry manually.
        setText((current) => (current.trim().length === 0 ? draft : current))
        toast.error(
          result.error === "RATE_LIMITED"
            ? "Bạn đang gửi quá nhanh"
            : "Không gửi được tin nhắn"
        )
      })
    }, 0)

    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected])

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return
    event.preventDefault()
    void submit()
  }

  const sendGif = async (url: string) => {
    if (disabled) return
    if (!connected) {
      toast.info("Đang mất kết nối, GIF sẽ được gửi khi kết nối lại")
      return
    }
    setSending(true)
    const result = await onSendGif(url)
    setSending(false)
    if (result.ok) {
      stickToBottomRef.current = true
      return
    }
    toast.error(
      result.error === "RATE_LIMITED"
        ? "Bạn đang gửi quá nhanh"
        : result.error === "INVALID_GIF_URL"
          ? "Link GIF không hợp lệ"
          : result.error === "DISCONNECTED" || result.error === "TIMEOUT"
            ? "Mất kết nối phòng"
            : "Không gửi được GIF"
    )
  }

  const scrollToBottom = () => {
    const viewport = scrollRootRef.current?.querySelector<HTMLElement>(
      "[data-slot='scroll-area-viewport']"
    )
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight
    }
  }

  useEffect(() => {
    const viewport = scrollRootRef.current?.querySelector<HTMLElement>(
      "[data-slot='scroll-area-viewport']"
    )
    if (!viewport) return

    const updateStickiness = () => {
      stickToBottomRef.current =
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 96
    }
    viewport.addEventListener("scroll", updateStickiness)
    updateStickiness()
    return () => viewport.removeEventListener("scroll", updateStickiness)
  }, [])

  useEffect(() => {
    if (stickToBottomRef.current) {
      const id = requestAnimationFrame(scrollToBottom)
      return () => cancelAnimationFrame(id)
    }
  }, [items])

  useEffect(() => {
    const id = requestAnimationFrame(scrollToBottom)
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3 rounded-lg border bg-card p-3 transition-shadow duration-200 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/50">
      <ScrollArea ref={scrollRootRef} className="min-h-0 w-full flex-1">
        <div className="min-w-0 px-3 pt-3">
          {items.length === 0 ? (
            <div className="flex min-h-52 w-full items-center justify-center px-4 text-center text-sm text-muted-foreground">
              Chưa có tin nhắn
            </div>
          ) : (
            items.map((item, index) => {
              if (item.kind === "system") {
                return (
                  <div key={item.id} className="my-2 flex justify-center">
                    <span className="label-mono rounded-full border border-dashed bg-elevated/60 px-2.5 py-1 !text-[10px] text-muted-foreground">
                      {item.text}
                    </span>
                  </div>
                )
              }

              const message = item
              const ownMessage = message.participantId === viewerId
              const prevItem = index > 0 ? items[index - 1] : null
              const prevParticipantId = prevItem && prevItem.kind === "message" ? prevItem.participantId : null
              const isFirstInGroup = !prevParticipantId || prevParticipantId !== message.participantId
              const nextItem = index < items.length - 1 ? items[index + 1] : null
              const nextParticipantId = nextItem && nextItem.kind === "message" ? nextItem.participantId : null
              const isLastInGroup = !nextParticipantId || nextParticipantId !== message.participantId
              return (
                <div
                  key={message.id}
                  className={[
                    "flex",
                    ownMessage ? "justify-end" : "justify-start",
                    isFirstInGroup ? "mt-2" : "mt-0.5",
                  ].join(" ")}
                >
                  <div
                    className={[
                      ownMessage ? "flex max-w-[88%] min-w-0 flex-row-reverse gap-2" : "flex max-w-[88%] min-w-0 gap-2",
                    ].join(" ")}
                  >
                    <Avatar size="sm" className="mt-1 shrink-0" style={{ opacity: isFirstInGroup ? 1 : 0 }}>
                      <AvatarFallback>{message.participantName.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div className={ownMessage ? "min-w-0 text-right" : "min-w-0"}>
                      {isFirstInGroup && (
                        <div className="mb-1 truncate text-xs text-muted-foreground">{message.participantName}</div>
                      )}
                      {message.gif ? (
                        <div
                          className={[
                            "inline-block overflow-hidden rounded-lg",
                            ownMessage ? "bg-primary/10" : "bg-muted",
                          ].join(" ")}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={message.gif}
                            alt={`GIF từ ${message.participantName}`}
                            className="max-h-48 w-auto max-w-full"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div
                          className={[
                            "overflow-hidden whitespace-pre-wrap wrap-break-word rounded-lg px-3 text-sm",
                            isLastInGroup ? "py-2" : "py-1.5",
                            ownMessage
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted",
                          ].join(" ")}
                        >
                          {message.text}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </ScrollArea>

      <form className="flex w-full shrink-0 items-end gap-2" onSubmit={handleSubmit}>
        <Textarea
          value={text}
          maxLength={300}
          rows={2}
          disabled={disabled}
          placeholder="Nhắn trong phòng"
          className="min-h-12 flex-1 resize-none text-sm"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <GifPicker disabled={disabled} apiBase={gifApiBase} onSelect={(url) => void sendGif(url)} />
        <Button size="icon" type="submit" disabled={sendDisabled} aria-label="Gửi tin nhắn">
          <SendIcon />
        </Button>
      </form>
    </div>
  )
}
