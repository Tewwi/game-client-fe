"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { io, type Socket } from "socket.io-client"
import { shipbattleOrigin, shipbattleSocketPath } from "./api"
import {
  clearBattleshipSession,
  generateRequestId,
  generateResumeToken,
  getBattleshipSession,
  storeBattleshipSession,
} from "./storage"
import type {
  BattleshipAck,
  BattleshipRoomConfig,
  BattleshipSession,
  MemberRole,
  RoomSnapshot,
  ShipPlacement,
} from "./types"

const disconnectedAck = {
  ok: false,
  error: { code: "DISCONNECTED", message: "Mất kết nối với máy chủ" },
} as const

export function useBattleshipSocket(codeParam?: string) {
  const socketRef = useRef<Socket | null>(null)
  const snapshotRef = useRef<RoomSnapshot | null>(null)
  const sessionRef = useRef<BattleshipSession | null>(null)
  const resumeInFlightRef = useRef(false)

  const [connected, setConnected] = useState(false)
  const [restoring, setRestoring] = useState(Boolean(codeParam))
  const [connectionError, setConnectionError] = useState(false)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [session, setSession] = useState<BattleshipSession | null>(null)
  const [sessionEpoch, setSessionEpoch] = useState(0)
  const [clockOffsetMs, setClockOffsetMs] = useState(0)
  const [roomClosed, setRoomClosed] = useState(false)

  const acceptSnapshot = useCallback((next: RoomSnapshot) => {
    if (
      snapshotRef.current?.code === next.code &&
      snapshotRef.current.stateVersion > next.stateVersion
    ) {
      return
    }
    snapshotRef.current = next
    setSnapshot(next)
    const serverTimeMs = Date.parse(next.serverTime)
    if (!Number.isNaN(serverTimeMs)) {
      setClockOffsetMs(Date.now() - serverTimeMs)
    }
  }, [])

  const emitAck = useCallback(
    async <T>(event: string, payload?: unknown): Promise<BattleshipAck<T>> => {
      const socket = socketRef.current
      if (!socket?.connected) return disconnectedAck
      try {
        return (await socket
          .timeout(6000)
          .emitWithAck(event, payload)) as BattleshipAck<T>
      } catch {
        return {
          ok: false,
          error: {
            code: socket.connected ? "TIMEOUT" : "DISCONNECTED",
            message: "Không nhận được phản hồi từ máy chủ",
          },
        }
      }
    },
    []
  )

  const resumeSession = useCallback(
    async (saved: BattleshipSession) => {
      if (resumeInFlightRef.current) return
      resumeInFlightRef.current = true
      try {
        const res = await emitAck<RoomSnapshot>("room:resume", {
          code: saved.code,
          participantId: saved.participantId,
          resumeToken: saved.resumeToken,
        })
        if (res.ok) {
          sessionRef.current = saved
          setSession(saved)
          setSessionEpoch((prev) => prev + 1)
          acceptSnapshot(res.data)
          setSessionError(null)
        } else {
          setSessionError(res.error.code)
          if (
            res.error.code === "ROOM_CLOSED" ||
            res.error.code === "ROOM_NOT_FOUND" ||
            res.error.code === "NOT_IN_ROOM"
          ) {
            clearBattleshipSession(saved.code)
            sessionRef.current = null
            setSession(null)
          }
        }
      } finally {
        resumeInFlightRef.current = false
        setRestoring(false)
      }
    },
    [emitAck, acceptSnapshot]
  )

  useEffect(() => {
    let unmounted = false
    const socket = io(shipbattleOrigin, {
      path: shipbattleSocketPath,
      transports: ["polling", "websocket"],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 15,
      reconnectionDelay: 1000,
    })

    socketRef.current = socket

    socket.on("connect", () => {
      if (unmounted) return
      setConnected(true)
      setConnectionError(false)

      const activeCode = codeParam?.toUpperCase()
      const saved = activeCode ? getBattleshipSession(activeCode) : null

      if (saved) {
        void resumeSession(saved)
      } else {
        setRestoring(false)
      }
    })

    socket.on("disconnect", () => {
      if (unmounted) return
      setConnected(false)
    })

    socket.on("connect_error", () => {
      if (unmounted) return
      setConnected(false)
      setConnectionError(true)
      setRestoring(false)
    })

    socket.on("room:snapshot", (data: RoomSnapshot) => {
      if (unmounted) return
      acceptSnapshot(data)
    })

    socket.on("room:closed", ({ code }: { code: string }) => {
      if (unmounted) return
      setRoomClosed(true)
      if (code) clearBattleshipSession(code)
    })

    return () => {
      unmounted = true
      socket.disconnect()
      socketRef.current = null
    }
  }, [codeParam, acceptSnapshot, resumeSession])

  const createRoom = useCallback(
    async (name: string, config: BattleshipRoomConfig) => {
      const resumeToken = generateResumeToken()
      const requestId = generateRequestId()
      const res = await emitAck<{ code: string; participantId: string }>(
        "room:create",
        {
          requestId,
          name: name.trim(),
          resumeToken,
          config,
        }
      )
      if (res.ok) {
        const newSession: BattleshipSession = {
          code: res.data.code,
          participantId: res.data.participantId,
          resumeToken,
        }
        storeBattleshipSession(newSession)
        sessionRef.current = newSession
        setSession(newSession)
        setSessionEpoch((prev) => prev + 1)
      }
      return res
    },
    [emitAck]
  )

  const joinRoom = useCallback(
    async (code: string, name: string, role: MemberRole = "contestant") => {
      const cleanCode = code.trim().toUpperCase()
      const resumeToken = generateResumeToken()
      const requestId = generateRequestId()
      const res = await emitAck<{ code: string; participantId: string }>(
        "room:join",
        {
          requestId,
          code: cleanCode,
          name: name.trim(),
          resumeToken,
          role,
        }
      )
      if (res.ok) {
        const newSession: BattleshipSession = {
          code: res.data.code,
          participantId: res.data.participantId,
          resumeToken,
        }
        storeBattleshipSession(newSession)
        sessionRef.current = newSession
        setSession(newSession)
        setSessionEpoch((prev) => prev + 1)
      }
      return res
    },
    [emitAck]
  )

  const placeShips = useCallback(
    async (ships: ShipPlacement[]) => {
      return emitAck<void>("game:place", {
        requestId: generateRequestId(),
        ships,
      })
    },
    [emitAck]
  )

  const setReady = useCallback(async () => {
    return emitAck<void>("game:ready", {
      requestId: generateRequestId(),
    })
  }, [emitAck])

  const fireShot = useCallback(
    async (x: number, y: number) => {
      return emitAck<void>("game:fire", {
        requestId: generateRequestId(),
        x,
        y,
      })
    },
    [emitAck]
  )

  const voteRematch = useCallback(async () => {
    return emitAck<void>("game:rematch", {
      requestId: generateRequestId(),
    })
  }, [emitAck])

  const startTournament = useCallback(async () => {
    return emitAck<void>("tournament:start", {
      requestId: generateRequestId(),
    })
  }, [emitAck])

  const leaveRoom = useCallback(async () => {
    if (sessionRef.current) {
      clearBattleshipSession(sessionRef.current.code)
    }
    const res = await emitAck<{ ok: boolean }>("room:leave", {
      requestId: generateRequestId(),
    })
    sessionRef.current = null
    setSession(null)
    setSnapshot(null)
    return res
  }, [emitAck])

  const closeRoom = useCallback(async () => {
    if (sessionRef.current) {
      clearBattleshipSession(sessionRef.current.code)
    }
    return emitAck<{ ok: boolean }>("room:close", {
      requestId: generateRequestId(),
    })
  }, [emitAck])

  const syncRoom = useCallback(async () => {
    const res = await emitAck<RoomSnapshot>("room:sync")
    if (res.ok) acceptSnapshot(res.data)
    return res
  }, [emitAck, acceptSnapshot])

  const getChatTicket = useCallback(async () => {
    const res = await emitAck<{ ticket: string }>("chat:ticket")
    if (res.ok) {
      return { ok: true as const, data: { ticket: res.data.ticket, expiresAt: "" } }
    }
    return { ok: false as const, error: res.error.message || res.error.code }
  }, [emitAck])

  const retryConnection = useCallback(() => {
    setConnectionError(false)
    socketRef.current?.connect()
  }, [])

  return {
    connected,
    restoring,
    connectionError,
    sessionError,
    roomClosed,
    snapshot,
    session,
    sessionEpoch,
    clockOffsetMs,
    command: {
      create: createRoom,
      join: joinRoom,
      placeShips,
      setReady,
      fire: fireShot,
      rematch: voteRematch,
      startTournament,
      leave: leaveRoom,
      close: closeRoom,
      sync: syncRoom,
      chatTicket: getChatTicket,
    },
    retryConnection,
  }
}
