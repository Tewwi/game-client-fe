"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CopyIcon, DicesIcon, Music2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { copyToClipboard } from "@/lib/clipboard"
import { useSocketStatus } from "@/components/socket-status-context"

export function TopNav() {
  const pathname = usePathname()
  const { status } = useSocketStatus()
  const liarBar = pathname.startsWith("/liar-bar") || pathname === "/game/liar-bar"
  const roomCode = pathname.match(/\/(?:song-guess|liar-bar)\/room\/([A-Za-z0-9]{6,10})/)?.[1]
  const roomPath = liarBar ? "/liar-bar/room" : "/song-guess/room"

  const copyRoomLink = async () => {
    if (!roomCode) return
    const ok = await copyToClipboard(`${window.location.origin}${roomPath}/${roomCode.toUpperCase()}`)
    if (ok) toast.success("Đã sao chép link phòng")
    else toast.error("Không sao chép được link")
  }

  return (
    <header className="arcade-nav sticky top-0 z-40 border-b bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[100rem] items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="arcade-brand flex items-center gap-2 font-semibold">{liarBar ? <DicesIcon className="size-5 text-primary" /> : <Music2Icon className="size-5 text-primary" />} Uwu Games</Link>
        <nav className="hidden items-center gap-3 text-sm text-muted-foreground sm:flex">
          <Link href={liarBar ? "/game/liar-bar" : "/game/song-guess"} className="hover:text-foreground">Chơi ngay</Link>
          <Link href="/#games" className="hover:text-foreground">Các game</Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <span className="hidden text-xs text-muted-foreground sm:inline">{status === "connected" ? "Online" : "Offline"}</span>
          {roomCode ? <Button variant="outline" size="sm" onClick={copyRoomLink}><CopyIcon className="size-4" /> Mời bạn</Button> : null}
        </div>
      </div>
    </header>
  )
}
