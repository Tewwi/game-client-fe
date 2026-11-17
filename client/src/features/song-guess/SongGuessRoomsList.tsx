"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { RefreshCwIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

import { fetchSongGuessRooms } from "./api"
import type { PublicSongGuessRoom } from "./types"

const phaseLabel: Record<PublicSongGuessRoom["phase"], string> = {
  lobby: "Đang chờ",
  countdown: "Sắp bắt đầu",
  playing: "Đang chơi",
  settling: "Đang tổng kết",
  roundReveal: "Hiện đáp án",
  finished: "Đã kết thúc",
  paused: "Tạm dừng",
}

export function SongGuessRoomsList() {
  const router = useRouter()
  const [rooms, setRooms] = useState<PublicSongGuessRoom[]>([])
  const [code, setCode] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setRooms(await fetchSongGuessRooms())
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  const open = (roomCode: string) => router.push(`/song-guess/room/${roomCode.toUpperCase()}`)

  useEffect(() => {
    const initial = setTimeout(() => void refresh(), 0)
    const interval = setInterval(() => void refresh(), 5_000)
    return () => { clearTimeout(initial); clearInterval(interval) }
  }, [refresh])

  return (
    <section className="rooms-panel mt-8 space-y-4 rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className="text-lg font-semibold">Phòng song-guess</h2><p className="text-sm text-muted-foreground">Chọn phòng hoặc nhập mã bạn bè chia sẻ.</p></div>
        <Button size="icon" variant="outline" disabled={loading} aria-label="Làm mới" onClick={() => void refresh()}><RefreshCwIcon className={loading ? "animate-spin" : ""} /></Button>
      </div>
      <div className="flex gap-2">
        <Input value={code} maxLength={6} placeholder="Mã phòng 6 ký tự" onChange={(event) => setCode(event.target.value.toUpperCase())} onKeyDown={(event) => { if (event.key === "Enter" && code.trim().length === 6) open(code.trim()) }} />
        <Button disabled={code.trim().length !== 6} onClick={() => open(code.trim())}>Vào phòng</Button>
      </div>
      {error ? <p className="text-sm text-destructive">Không tải được danh sách phòng.</p> : null}
      {rooms.length === 0 && !loading ? <p className="text-sm text-muted-foreground">Chưa có phòng đang mở.</p> : null}
      <ul className="grid gap-2 sm:grid-cols-2">
        {rooms.map((room) => <li key={room.code} className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><p className="font-mono font-semibold">{room.code}</p><p className="text-xs text-muted-foreground">{room.participantCount} người · {phaseLabel[room.phase]} · Host: {room.hostName ?? "—"}</p></div><Button size="sm" variant="outline" onClick={() => open(room.code)}>Tham gia</Button></li>)}
      </ul>
    </section>
  )
}
