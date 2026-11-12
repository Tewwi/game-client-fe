"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { io, type Socket } from "socket.io-client"

import { songGuessSocketOrigin, songGuessSocketPath } from "./api"
import { isNewerSongGuessSnapshot, mergeSyncedSongGuessSnapshot } from "./snapshot-order"
import { clearSongGuessSession, getSongGuessSession, storeSongGuessSession } from "./storage"
import type {
  SongGuessAck,
  SongGuessAnswerResult,
  SongGuessChatMessage,
  SongGuessConfig,
  SongGuessSession,
  SongGuessSnapshot,
} from "./types"

const ACK_TIMEOUT_MS = 8_000

function mergeMessages(current: SongGuessChatMessage[], incoming: SongGuessChatMessage[]) {
  const byId = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) byId.set(message.id, message)
  return [...byId.values()].sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt))
}

export function useSongGuessSocket(code?: string, enabled = true) {
  const socketRef = useRef<Socket | null>(null)
  const snapshotRef = useRef<SongGuessSnapshot | null>(null)
  const syncInFlightRef = useRef(false)
  const [connected, setConnected] = useState(false)
  const [restoring, setRestoring] = useState(Boolean(code))
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [connectionError, setConnectionError] = useState(false)
  const [snapshot, setSnapshotState] = useState<SongGuessSnapshot | null>(null)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const [messages, setMessages] = useState<SongGuessChatMessage[]>([])

  const acceptSnapshot = useCallback((next: SongGuessSnapshot) => {
    if (!isNewerSongGuessSnapshot(snapshotRef.current, next)) return
    snapshotRef.current = next
    setClockOffsetMs(Date.now() - Date.parse(next.serverTime))
    setSnapshotState(next)
  }, [])

  const emitAck = useCallback(async <T,>(event: string, payload: unknown): Promise<SongGuessAck<T>> => {
    const socket = socketRef.current
    if (!socket?.connected) return { ok: false, error: "DISCONNECTED" }
    const send = () => new Promise<SongGuessAck<T>>((resolve) => {
      let settled = false
      const timer = window.setTimeout(() => {
        if (!settled) {
          settled = true
          resolve({ ok: false, error: "TIMEOUT", retryable: true })
        }
      }, ACK_TIMEOUT_MS)
      socket.emit(event, payload, (ack: SongGuessAck<T>) => {
        if (settled) return
        settled = true
        window.clearTimeout(timer)
        resolve(ack)
      })
    })
    const first = await send()
    // A timed-out mutation may already have committed. Its retry must carry the
    // same requestId and payload so the backend can return its stored receipt.
    if (!first.ok && (first.error === "TIMEOUT" || first.retryable) && socket.connected) return send()
    return first
  }, [])

  const mutation = useCallback(<T,>(event: string, fields: Record<string, unknown> = {}) =>
    emitAck<T>(event, { requestId: crypto.randomUUID(), ...fields }), [emitAck])

  const sync = useCallback(async (): Promise<SongGuessAck<SongGuessSnapshot>> => {
    if (syncInFlightRef.current) return { ok: false, error: "SYNC_IN_PROGRESS" }
    syncInFlightRef.current = true
    try {
      const result = await emitAck<SongGuessSnapshot>("room:sync", {})
      if (result.ok) {
        const merged = mergeSyncedSongGuessSnapshot(snapshotRef.current, result.data)
        if (merged) {
          snapshotRef.current = merged
          setClockOffsetMs(Date.now() - Date.parse(merged.serverTime))
          setSnapshotState(merged)
        }
      }
      return result
    } finally {
      syncInFlightRef.current = false
    }
  }, [emitAck])

  const loadHistory = useCallback(async () => {
    const result = await emitAck<SongGuessChatMessage[]>("chat:history", {})
    if (result.ok) setMessages((current) => mergeMessages(current, result.data))
  }, [emitAck])

  const applySession = useCallback((session: SongGuessSession, name: string) => {
    storeSongGuessSession(session.code, { participantId: session.participantId, token: session.token, name })
    setSessionError(null)
    acceptSnapshot(session.snapshot)
    void loadHistory()
    void sync()
  }, [acceptSnapshot, loadHistory, sync])

  const command = useMemo(() => ({
    create: async (name: string, config: SongGuessConfig) => {
      const result = await mutation<SongGuessSession>("room:create", { name: name.trim(), config })
      if (result.ok) applySession(result.data, name.trim())
      return result
    },
    join: async (roomCode: string, name: string) => {
      const result = await mutation<SongGuessSession>("room:join", { code: roomCode.toUpperCase(), name: name.trim() })
      if (result.ok) applySession(result.data, name.trim())
      return result
    },
    resume: async (roomCode: string) => {
      const saved = getSongGuessSession(roomCode)
      if (!saved) return { ok: false, error: "NO_SESSION" } as SongGuessAck<SongGuessSession>
      const result = await mutation<SongGuessSession>("room:resume", {
        code: roomCode.toUpperCase(), participantId: saved.participantId, token: saved.token,
      })
      if (result.ok) {
        applySession(result.data, saved.name)
      } else if (["INVALID_SESSION", "ROOM_NOT_FOUND"].includes(result.error)) {
        clearSongGuessSession(roomCode)
        snapshotRef.current = null
        setSnapshotState(null)
      }
      return result
    },
    start: () => mutation("song-guess:start"),
    answer: (roundId: string, roundRevision: number, answer: string) =>
      mutation<SongGuessAnswerResult>("song-guess:answer", { roundId, roundRevision, answer: answer.trim() }),
    skip: () => mutation("song-guess:skip"),
    next: () => mutation("song-guess:next"),
    continue: () => mutation("song-guess:continue"),
    rematch: () => mutation("song-guess:rematch"),
    sendChat: (payload: { text: string } | { gifUrl: string }) =>
      mutation<SongGuessChatMessage>("chat:send", payload),
    sync,
  }), [mutation, sync, applySession])

  useEffect(() => {
    if (!enabled) return
    const socket = io(songGuessSocketOrigin, {
      path: songGuessSocketPath,
      withCredentials: true,
      autoConnect: false,
    })
    socketRef.current = socket
    let active = true

    socket.on("connect", () => {
      if (!active) return
      setConnected(true)
      setConnectionError(false)
      setSessionError(null)
      if (code) {
        setRestoring(true)
        void command.resume(code).then((result) => {
          if (!active) return
          setRestoring(false)
          if (!result.ok && result.error !== "NO_SESSION" && result.error !== "INVALID_SESSION" && result.error !== "ROOM_NOT_FOUND") {
            setSessionError(result.error)
          }
        })
      }
    })
    socket.on("disconnect", () => setConnected(false))
    socket.on("connect_error", () => {
      if (!active) return
      setConnectionError(true)
      setRestoring(false)
    })
    socket.on("room:snapshot", (next: SongGuessSnapshot) => {
      if (active) acceptSnapshot(next)
    })
    socket.on("chat:message", (message: SongGuessChatMessage) => {
      if (active) setMessages((current) => mergeMessages(current, [message]))
    })
    socket.on("session:replaced", () => {
      if (!active) return
      setSessionError("SESSION_REPLACED")
      setConnected(false)
      socket.disconnect()
    })

    const presenceTimer = window.setInterval(() => {
      if (socket.connected && code && snapshotRef.current?.viewer) socket.emit("system:ping", {})
    }, 30_000)
    const syncTimer = window.setInterval(() => {
      if (socket.connected && code && snapshotRef.current?.viewer) void command.sync()
    }, 15_000)
    socket.connect()

    return () => {
      active = false
      window.clearInterval(presenceTimer)
      window.clearInterval(syncTimer)
      socket.disconnect()
      socketRef.current = null
    }
  }, [acceptSnapshot, code, command, enabled])

  return {
    connected, restoring, sessionError, connectionError, snapshot, clockOffsetMs, messages, command,
    retryConnection: () => socketRef.current?.connect(),
    disconnect: () => {
      socketRef.current?.disconnect()
      setConnected(false)
    },
  }
}
