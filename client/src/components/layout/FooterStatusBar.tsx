"use client"

import { usePathname } from "next/navigation"
import { useSocketStatus } from "@/components/socket-status-context"

export function FooterStatusBar() {
  const { status, latency } = useSocketStatus()
  const pathname = usePathname()
  const game = pathname.startsWith("/liar-bar") || pathname === "/game/liar-bar" ? "Liar Bar" : "Song Guess"
  return (
    <footer className="arcade-footer fixed inset-x-0 bottom-0 z-40 border-t bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-9 w-full max-w-[100rem] items-center justify-between px-4 font-mono text-[11px] text-muted-foreground sm:px-6">
        <span>{game}</span>
        <span>SOCKET: {status.toUpperCase()}{status === "connected" && latency !== null ? ` (${latency}ms)` : ""}</span>
      </div>
    </footer>
  )
}
