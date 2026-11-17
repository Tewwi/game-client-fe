"use client"

import type { ReactNode } from "react"
import { CopyIcon, FastForwardIcon, LogOutIcon, UsersIcon } from "lucide-react"
import { toast } from "sonner"
import { copyToClipboard } from "@/lib/clipboard"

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
import { Button } from "@/components/ui/button"
import { Timer } from "@/components/room/Timer"

type RoomHeaderBarProps = {
  code: string
  connected: boolean
  onlineCount: number
  isHost?: boolean
  round?: number
  matchNumber?: number
  totalMatches?: number
  deadlineAt?: number | null
  onCloseMatch?(): void
  onLeave(): void
  roomPath?: string
  leaveLabel?: string
  leaveDescription?: string
  /** Extra badges inserted after the participant count (round, mode, score…). */
  extraBadges?: ReactNode
  /** Right-aligned content rendered before the host/leave actions. */
  trailing?: ReactNode
  actionsSlot?: ReactNode
}

export function RoomHeaderBar({
  code,
  connected,
  onlineCount,
  isHost = false,
  round,
  matchNumber,
  totalMatches,
  deadlineAt,
  onCloseMatch,
  onLeave,
  roomPath,
  leaveLabel = "Rời phòng",
  leaveDescription = "Bạn có thể tham gia lại bằng tên khác nếu phòng vẫn còn.",
  extraBadges,
  trailing,
  actionsSlot,
}: RoomHeaderBarProps) {
  const copyRoom = async () => {
    const path = roomPath ?? `/room/${code}`
    const url = typeof window === "undefined" ? path : `${window.location.origin}${path}`
    const success = await copyToClipboard(url)
    if (success) toast.success("Đã copy link phòng")
    else toast.error("Không thể copy link phòng")
  }

  return (
    <div className="room-toolbar sticky top-[var(--chrome-h)] z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[84rem] flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
        <button
          type="button"
          onClick={() => void copyRoom()}
          className="group flex items-center gap-2 rounded-md border bg-elevated px-2.5 py-1.5 transition-colors hover:border-primary/40"
          aria-label="Copy link phòng"
        >
          <span className="label-mono text-tiny text-primary">#{code}</span>
          <CopyIcon className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
        </button>

        <span className="hidden h-5 w-px bg-border sm:block" />

        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {typeof round === "number" && typeof matchNumber === "number" && typeof totalMatches === "number" ? (
            <span className="badge-pill">
              <span className="label-mono text-micro !text-inherit">
                VÒNG {round} · {matchNumber}/{totalMatches}
              </span>
            </span>
          ) : null}

          <span className="badge-pill gap-1.5">
            <span className={connected ? "dot-live" : "size-[7px] rounded-full bg-destructive"} />
            <span className="label-mono text-micro !text-inherit">{connected ? "ONLINE" : "OFFLINE"}</span>
          </span>

          <span className="badge-pill gap-1.5">
            <UsersIcon className="size-3" />
            <span className="label-mono text-micro !text-inherit">{onlineCount} NGƯỜI</span>
          </span>

          {typeof deadlineAt === "number" ? (
            <span className="badge-pill gap-1.5">
              <span className="label-mono text-micro !text-inherit">
                <Timer deadlineAt={deadlineAt} />
              </span>
            </span>
          ) : null}

          {extraBadges}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {trailing}

          {isHost && onCloseMatch ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" className="gap-1.5">
                  <FastForwardIcon className="size-3.5" />
                  <span className="hidden sm:inline">Chốt trận sớm</span>
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Chốt trận hiện tại?</AlertDialogTitle>
                  <AlertDialogDescription>Trận sẽ tính theo số phiếu hiện có.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Hủy</AlertDialogCancel>
                  <AlertDialogAction onClick={onCloseMatch}>Chốt</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : null}

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="sm" variant="ghost" className="gap-1.5 text-muted-foreground">
                <LogOutIcon className="size-3.5" />
                <span className="hidden sm:inline">{leaveLabel}</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{leaveLabel}?</AlertDialogTitle>
                <AlertDialogDescription>
                  {leaveDescription}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Hủy</AlertDialogCancel>
                <AlertDialogAction onClick={onLeave}>{leaveLabel}</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {actionsSlot}
        </div>
      </div>
    </div>
  )
}
