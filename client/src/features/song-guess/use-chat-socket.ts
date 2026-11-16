"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { io, type Socket } from "socket.io-client"

import { chatSocketOrigin, chatSocketPath } from "./chat-api"
import { mergeChatMessages } from "./chat-messages"
import { sendChatWithRetry, type ChatContent } from "./chat-send"
import type { SongGuessAck, SongGuessChatMessage } from "./types"

type ChatStatus = "idle" | "connecting" | "connected" | "offline" | "removed"
type TicketResult = SongGuessAck<{ ticket: string; expiresAt: string }>

export function useChatSocket(roomSession: string | null, getTicket: () => Promise<TicketResult>) {
  const socketRef = useRef<Socket | null>(null)
  const pendingRef = useRef<{ key: string; requestId: string } | null>(null)
  const [messages, setMessages] = useState<SongGuessChatMessage[]>([])
  const [status, setStatus] = useState<ChatStatus>("idle")
  const [error, setError] = useState<string | null>(null)
  const [retryVersion, setRetryVersion] = useState(0)

  const send = useCallback(async (content: ChatContent): Promise<SongGuessAck<SongGuessChatMessage>> => {
    const socket = socketRef.current
    if (!socket?.connected) return { ok: false, error: "DISCONNECTED" }
    const key = JSON.stringify(content)
    const requestId = pendingRef.current?.key === key ? pendingRef.current.requestId : crypto.randomUUID()
    pendingRef.current = { key, requestId }
    const result = await sendChatWithRetry(socket, content, requestId)
    if (socketRef.current === socket) {
      if (result.ok) {
        setMessages((current) => mergeChatMessages(current, [result.data]))
        pendingRef.current = null
      } else if (result.error !== "STORAGE_UNAVAILABLE" && result.error !== "TIMEOUT" && result.error !== "DISCONNECTED") {
        pendingRef.current = null
      }
    }
    return result
  }, [])

  const history = useCallback(async () => {
    const socket = socketRef.current
    if (!socket?.connected) return
    try {
      const result = await socket.timeout(5_000).emitWithAck("chat:history") as SongGuessAck<SongGuessChatMessage[]>
      if (socketRef.current !== socket) return
      if (result.ok) setMessages((current) => mergeChatMessages(current, result.data))
      else setError(result.error)
    } catch {
      if (socketRef.current === socket) setError("HISTORY_UNAVAILABLE")
    }
  }, [])

  useEffect(() => {
    if (!roomSession) return
    let active = true
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const socket = io(chatSocketOrigin, {
      path: chatSocketPath,
      transports: ["websocket"],
      autoConnect: false,
      reconnection: false,
      auth: (callback) => {
        void getTicket().then((result) => {
          if (!active) return
          if (result.ok) callback({ ticket: result.data.ticket })
          else {
            setError(result.error)
            callback({})
          }
        }, () => {
          if (!active) return
          setError("GAME_UNAVAILABLE")
          callback({})
        })
      },
    })
    socketRef.current = socket
    queueMicrotask(() => {
      if (active) {
        setStatus("connecting")
        setError(null)
      }
    })
    const scheduleReconnect = () => {
      if (stopped || !active || timer) return
      timer = setTimeout(() => {
        timer = undefined
        if (active && !stopped) {
          setStatus("connecting")
          socket.connect()
        }
      }, 1_500)
    }
    socket.on("chat:message", (message: SongGuessChatMessage) => {
      if (active) setMessages((current) => mergeChatMessages(current, [message]))
    })
    socket.on("connect", () => {
      if (!active) return
      setStatus("connected")
      setError(null)
      void history()
    })
    socket.on("connect_error", (reason: Error & { data?: { error?: string } }) => {
      if (!active) return
      const code = reason.data?.error ?? reason.message
      setError(code)
      setStatus(code === "NOT_IN_ROOM" ? "removed" : "offline")
      if (code === "NOT_IN_ROOM" || code === "INVALID_TICKET") {
        stopped = true
        setMessages([])
        pendingRef.current = null
      }
      else scheduleReconnect()
    })
    socket.on("disconnect", (reason) => {
      if (!active) return
      setStatus(reason === "io server disconnect" ? "removed" : "offline")
      if (reason === "io server disconnect") {
        stopped = true
        setMessages([])
        pendingRef.current = null
      } else scheduleReconnect()
    })
    socket.connect()
    return () => {
      active = false
      stopped = true
      clearTimeout(timer)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
      pendingRef.current = null
      setMessages([])
      setStatus("idle")
    }
  }, [roomSession, getTicket, history, retryVersion])

  return { messages, status, error, send, history, retry: () => setRetryVersion((version) => version + 1) }
}
