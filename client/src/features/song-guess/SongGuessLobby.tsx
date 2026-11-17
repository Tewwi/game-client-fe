"use client"

import { useRouter } from "next/navigation"
import { CopyIcon, CrownIcon, Gamepad2Icon, LogOutIcon, PlayIcon, UsersIcon, WifiIcon, WifiOffIcon } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { SongGuessSnapshot } from "./types"
import { copyToClipboard } from "@/lib/clipboard"

type SongGuessLobbyProps = {
  snapshot: SongGuessSnapshot
  onStart(): void
  canStart: boolean
  onLeave(): void
}

export function SongGuessLobby({ snapshot, onStart, onLeave, canStart }: SongGuessLobbyProps) {
  const router = useRouter()
  const roomUrl = typeof window === "undefined" ? `/song-guess/room/${snapshot.code}` : `${window.location.origin}/song-guess/room/${snapshot.code}`

  const copyRoom = async () => {
    const success = await copyToClipboard(roomUrl)
    if (success) toast.success("Đã copy link phòng")
    else toast.error("Không thể copy link phòng")
  }

  return (
    <section className="game-lobby mx-auto w-full max-w-3xl space-y-5 px-4 py-8 sm:px-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="text-base tracking-normal">{snapshot.code}</Badge>
          <Badge variant="secondary">{snapshot.config.totalRounds} round</Badge>
          <Badge variant="outline">{snapshot.config.answerTimeSeconds}s / round</Badge>
        </div>
        <h1 className="text-3xl font-semibold tracking-normal sm:text-4xl">Đoán tên bài hát</h1>
        <p className="max-w-2xl text-muted-foreground">
          Nghe đoạn nhạc và đoán tên bài hát. Trả lời càng nhanh, điểm càng cao!
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="icon" variant="outline" aria-label="Back to game hub" onClick={() => router.push("/")}>
          <Gamepad2Icon />
        </Button>
        <Button size="icon" variant="outline" aria-label="Copy link phòng" onClick={copyRoom}>
          <CopyIcon />
        </Button>
        {snapshot.viewer?.isHost ? (
          <Button disabled={!canStart} onClick={onStart}>
            <PlayIcon />
            Bắt đầu
          </Button>
        ) : (
          <Button disabled variant="secondary">
            Chờ host bắt đầu
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline">
              <LogOutIcon />
              Tạm rời phòng
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Tạm rời phòng?</AlertDialogTitle>
              <AlertDialogDescription>Kết nối sẽ ngắt. Phiên chơi vẫn được lưu để bạn quay lại phòng này.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction onClick={onLeave}>Tạm rời phòng</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <UsersIcon className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium text-muted-foreground">
            Người trong phòng ({snapshot.participants.length}/50)
          </h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {snapshot.participants.map((participant) => (
            <div key={participant.id} className="flex items-center gap-3 rounded-lg border bg-card p-3">
              <Avatar className="size-8">
                <AvatarFallback>{participant.name.slice(0, 2).toUpperCase()}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{participant.name}</div>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  {participant.isOnline ? <WifiIcon className="size-3" /> : <WifiOffIcon className="size-3" />}
                  {participant.isOnline ? "Đang online" : "Tạm rời"}
                </div>
              </div>
              {participant.isHost ? (
                <Badge variant="secondary" className="gap-1">
                  <CrownIcon className="size-3" />
                  Host
                </Badge>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
