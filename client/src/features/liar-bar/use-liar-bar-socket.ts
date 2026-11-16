"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { io, type Socket } from "socket.io-client"

import { liarBarOrigin, liarBarSocketPath } from "./api"
import {
  clearLiarBarPending,
  clearLiarBarSession,
  getLiarBarPending,
  getLiarBarSession,
  newResumeToken,
  storeLiarBarPending,
  storeLiarBarSession,
} from "./storage"
import type {
  LiarBarAck,
  LiarBarPending,
  LiarBarReceipt,
  LiarBarSession,
  LiarBarSnapshot,
  PenaltyMode,
} from "./types"

const disconnected = {
  ok: false,
  error: { code: "DISCONNECTED", message: "DISCONNECTED" },
} as const

export function useLiarBarSocket(code?: string) {
  const socketRef = useRef<Socket | null>(null)
  const snapshotRef = useRef<LiarBarSnapshot | null>(null)
  const sessionRef = useRef<LiarBarSession | null>(null)
  const resumeInFlightRef = useRef(false)
  const [connected, setConnected] = useState(false)
  const [restoring, setRestoring] = useState(Boolean(code))
  const [connectionError, setConnectionError] = useState(false)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [systemStatus, setSystemStatus] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<LiarBarSnapshot | null>(null)
  const [session, setSession] = useState<LiarBarSession | null>(null)
  const [recoveredReceipt, setRecoveredReceipt] =
    useState<LiarBarReceipt | null>(null)
  const [sessionEpoch, setSessionEpoch] = useState(0)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)

  const acceptSnapshot = useCallback((next: LiarBarSnapshot) => {
    if (
      snapshotRef.current?.roomId === next.roomId &&
      snapshotRef.current.stateVersion > next.stateVersion
    )
      return
    snapshotRef.current = next
    setSnapshot(next)
    setClockOffsetMs(Date.now() - next.serverTime)
    setSystemStatus(null)
  }, [])

  const emitAck = useCallback(
    async <T>(event: string, payload?: unknown): Promise<LiarBarAck<T>> => {
      const socket = socketRef.current
      if (!socket?.connected) return disconnected
      try {
        return (await socket
          .timeout(6_000)
          .emitWithAck(event, payload)) as LiarBarAck<T>
      } catch {
        return {
          ok: false,
          error: {
            code: socket.connected ? "TIMEOUT" : "DISCONNECTED",
            message: "Không nhận được phản hồi",
          },
        }
      }
    },
    []
  )

  const attach = useCallback(
    async (saved: LiarBarSession, alreadyAttached = false) => {
      if (resumeInFlightRef.current)
        return {
          ok: false as const,
          error: { code: "RESUME_IN_PROGRESS", message: "RESUME_IN_PROGRESS" },
        }
      resumeInFlightRef.current = true
      let result: LiarBarAck<LiarBarSnapshot>
      try {
        if (alreadyAttached) {
          result = await emitAck<LiarBarSnapshot>("room:sync")
          if (!result.ok && result.error.code === "NOT_JOINED") {
            result = await emitAck<LiarBarSnapshot>("room:resume", {
              roomId: saved.roomId,
              resumeToken: saved.resumeToken,
            })
          }
        } else {
          result = await emitAck<LiarBarSnapshot>("room:resume", {
            roomId: saved.roomId,
            resumeToken: saved.resumeToken,
          })
        }
        if (result.ok) {
          sessionRef.current = saved
          setSession(saved)
          setSessionError(null)
          acceptSnapshot(result.data)
          setSessionEpoch((value) => value + 1)
        } else {
          setSessionError(result.error.code)
          if (
            ["INVALID_RESUME", "RESUME_EXPIRED", "ROOM_NOT_FOUND"].includes(
              result.error.code
            )
          ) {
            clearLiarBarSession(saved.code)
            sessionRef.current = null
            setSession(null)
            setSnapshot(null)
            snapshotRef.current = null
          }
        }
        return result
      } finally {
        resumeInFlightRef.current = false
      }
    },
    [acceptSnapshot, emitAck]
  )

  const finishPending = useCallback(
    async (pending: LiarBarPending): Promise<LiarBarAck<LiarBarReceipt>> => {
      let result = await emitAck<LiarBarReceipt>(pending.event, pending.payload)
      if (
        !result.ok &&
        ["TIMEOUT", "DISCONNECTED"].includes(result.error.code) &&
        socketRef.current?.connected
      ) {
        result = await emitAck<LiarBarReceipt>(pending.event, pending.payload)
      }
      if (!result.ok) {
        if (
          !["TIMEOUT", "DISCONNECTED", "SERVICE_UNAVAILABLE"].includes(
            result.error.code
          )
        )
          clearLiarBarPending()
        return result
      }
      const saved = {
        roomId: result.data.roomId,
        participantId: result.data.participantId,
        code: result.data.code,
        resumeToken: pending.payload.resumeToken,
      }
      storeLiarBarSession(saved)
      clearLiarBarPending()
      await attach(saved, true)
      setRecoveredReceipt(result.data)
      return result
    },
    [attach, emitAck]
  )

  const sync = useCallback(async () => {
    const result = await emitAck<LiarBarSnapshot>("room:sync")
    if (result.ok) acceptSnapshot(result.data)
    return result
  }, [acceptSnapshot, emitAck])

  const mutate = useCallback(
    async (event: string, fields: Record<string, unknown> = {}) => {
      const payload = {
        commandId: crypto.randomUUID(),
        expectedVersion: snapshotRef.current?.stateVersion,
        ...fields,
      }
      let result = await emitAck<{ appliedVersion: number }>(event, payload)
      if (!result.ok && result.error.code === "TIMEOUT")
        result = await emitAck(event, payload)
      if (!result.ok && result.error.code === "VERSION_CONFLICT") void sync()
      else if (
        result.ok &&
        snapshotRef.current &&
        snapshotRef.current.stateVersion < result.data.appliedVersion
      )
        void sync()
      return result
    },
    [emitAck, sync]
  )

  const command = useMemo(
    () => ({
      create: (name: string, penaltyMode: PenaltyMode) => {
        const previous = getLiarBarPending()
        const pending =
          previous?.event === "room:create" &&
          previous.payload.name === name.trim() &&
          previous.payload.penaltyMode === penaltyMode
            ? previous
            : {
                event: "room:create" as const,
                payload: {
                  commandId: crypto.randomUUID(),
                  name: name.trim(),
                  resumeToken: newResumeToken(),
                  penaltyMode,
                },
              }
        storeLiarBarPending(pending)
        return finishPending(pending)
      },
      join: (roomCode: string, name: string) => {
        const previous = getLiarBarPending()
        const pending =
          previous?.event === "room:join" &&
          previous.payload.code === roomCode.toUpperCase() &&
          previous.payload.name === name.trim()
            ? previous
            : {
                event: "room:join" as const,
                payload: {
                  commandId: crypto.randomUUID(),
                  code: roomCode.toUpperCase(),
                  name: name.trim(),
                  resumeToken: newResumeToken(),
                },
              }
        storeLiarBarPending(pending)
        return finishPending(pending)
      },
      ready: (ready: boolean) => mutate("room:ready", { ready }),
      configure: (penaltyMode: PenaltyMode) =>
        mutate("room:configure", { penaltyMode }),
      start: () => mutate("game:start"),
      play: (indices: number[]) => mutate("game:play", { indices }),
      challenge: () => mutate("game:challenge"),
      rematch: () => mutate("game:rematch"),
      leave: () => mutate("room:leave"),
      chatTicket: async () => {
        const result = await emitAck<{ ticket: string; expiresAt: string }>(
          "chat:ticket"
        )
        return result.ok
          ? result
          : { ok: false as const, error: result.error.code }
      },
      sync,
    }),
    [emitAck, finishPending, mutate, sync]
  )

  useEffect(() => {
    const socket = io(liarBarOrigin, {
      path: liarBarSocketPath,
      autoConnect: false,
    })
    socketRef.current = socket
    let active = true
    socket.on("connect", () => {
      if (!active) return
      setConnected(true)
      setConnectionError(false)
      setSystemStatus(null)
      const saved = code ? getLiarBarSession(code) : null
      if (saved) {
        setRestoring(true)
        void attach(saved).finally(() => {
          if (active) setRestoring(false)
        })
      } else {
        setRestoring(false)
        const pending = getLiarBarPending()
        if (pending && (!code || pending.payload.code === code))
          void finishPending(pending)
      }
    })
    socket.on("disconnect", () => {
      setConnected(false)
      sessionRef.current = null
      setSessionEpoch(0)
    })
    socket.on("connect_error", () => {
      if (!active) return
      setConnectionError(true)
      setRestoring(false)
    })
    socket.on("room:snapshot", (next: LiarBarSnapshot) => {
      if (active) acceptSnapshot(next)
    })
    socket.on("room:closed", () => {
      if (sessionRef.current) clearLiarBarSession(sessionRef.current.code)
      sessionRef.current = null
      setSessionError("ROOM_CLOSED")
      setSession(null)
      setSessionEpoch(0)
    })
    socket.on("system:status", ({ status }: { status: string }) => {
      if (active) setSystemStatus(status)
    })
    const interval = window.setInterval(() => {
      if (
        socket.connected &&
        code &&
        !sessionRef.current &&
        !resumeInFlightRef.current
      ) {
        const saved = getLiarBarSession(code)
        if (saved) void attach(saved)
      } else if (socket.connected && sessionRef.current) {
        void emitAck<{ stateVersion: number; serverTime: number }>(
          "system:ping"
        ).then((result) => {
          if (
            result.ok &&
            snapshotRef.current &&
            result.data.stateVersion > snapshotRef.current.stateVersion
          )
            void sync()
        })
      }
    }, 10_000)
    socket.connect()
    return () => {
      active = false
      window.clearInterval(interval)
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [acceptSnapshot, attach, code, emitAck, finishPending, sync])

  return {
    connected,
    restoring,
    connectionError,
    sessionError,
    systemStatus,
    snapshot,
    session,
    sessionEpoch,
    clockOffsetMs,
    recoveredReceipt,
    command,
    retryConnection: () => socketRef.current?.connect(),
    clearSession: () => {
      if (sessionRef.current) clearLiarBarSession(sessionRef.current.code)
      sessionRef.current = null
      setSession(null)
      setSessionEpoch(0)
      socketRef.current?.disconnect()
    },
  }
}
