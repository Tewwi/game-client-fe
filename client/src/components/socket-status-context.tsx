"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { io } from "socket.io-client"
import { usePathname } from "next/navigation"
import { songGuessSocketOrigin, songGuessSocketPath } from "@/features/song-guess/api"
import { liarBarOrigin, liarBarSocketPath } from "@/features/liar-bar/api"

type SocketStatus = { status: "connecting" | "connected" | "offline"; latency: number | null }
const SocketStatusContext = createContext<SocketStatus>({ status: "connecting", latency: null })

export function SocketStatusProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const liarBar = pathname.startsWith("/liar-bar") || pathname === "/game/liar-bar"
  const [value, setValue] = useState<SocketStatus>({ status: "connecting", latency: null })
  useEffect(() => {
    const socket = io(liarBar ? liarBarOrigin : songGuessSocketOrigin, { path: liarBar ? liarBarSocketPath : songGuessSocketPath, withCredentials: !liarBar })
    const ping = () => {
      const started = Date.now()
      socket.timeout(3000).emit("system:ping", {}, (error: Error | null) => {
        if (!error) setValue({ status: "connected", latency: Date.now() - started })
      })
    }
    socket.on("connect", () => {
      setValue({ status: "connected", latency: null })
      if (!liarBar) ping()
    })
    socket.on("disconnect", () => setValue({ status: "offline", latency: null }))
    socket.on("connect_error", () => setValue({ status: "offline", latency: null }))
    const interval = setInterval(() => { if (socket.connected && !liarBar) ping() }, 10000)
    return () => { clearInterval(interval); socket.disconnect() }
  }, [liarBar])
  return <SocketStatusContext.Provider value={value}>{children}</SocketStatusContext.Provider>
}

export function useSocketStatus() {
  return useContext(SocketStatusContext)
}
