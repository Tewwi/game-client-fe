"use client"

import Link from "next/link"
import { AnchorIcon, CopyIcon, LogOutIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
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
import { Timer } from "@/components/room/Timer"
import { copyToClipboard } from "@/lib/clipboard"
import styles from "./battleship.module.css"

interface BattleshipRoomHeaderProps {
  code: string
  connected: boolean
  onlineCount: number
  isHost: boolean
  deadlineAt: number | null
  busy: boolean
  onLeave: () => void
  onClose: () => void
}

export function BattleshipRoomHeader({
  code,
  connected,
  onlineCount,
  isHost,
  deadlineAt,
  busy,
  onLeave,
  onClose,
}: BattleshipRoomHeaderProps) {
  const copyInvite = async () => {
    const copied = await copyToClipboard(
      `${window.location.origin}/battleship/room/${code}`
    )
    if (copied) toast.success("Đã sao chép liên kết mời.")
    else toast.error("Không sao chép được. Bạn có thể chia sẻ mã phòng.")
  }
  return (
    <header className={styles.roomHeader}>
      <div className={styles.roomHeaderInner}>
        <Link href="/game/battleship" className={styles.roomBrand}>
          <AnchorIcon className="size-5" />
          <strong>Hải chiến</strong>
        </Link>
        <button
          type="button"
          className={styles.copyCode}
          onClick={() => void copyInvite()}
          aria-label={`Sao chép liên kết phòng ${code}`}
        >
          {code}
          <CopyIcon className="size-3.5" />
        </button>
        <span className={styles.headerStatus}>
          <i className={connected ? styles.onlineDot : styles.offlineDot} />
          {connected ? `${onlineCount} người đang kết nối` : "Mất kết nối"}
        </span>
        {deadlineAt !== null && (
          <span className={styles.timer}>
            Còn <Timer deadlineAt={deadlineAt} />
          </span>
        )}
        <div className={styles.headerActions}>
          {isHost && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={busy}>
                  Đóng phòng
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Đóng phòng Hải chiến?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Trận đấu sẽ dừng và tất cả người chơi sẽ rời phòng. Bạn cần
                    tạo phòng mới để chơi tiếp.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Hủy</AlertDialogCancel>
                  <AlertDialogAction onClick={onClose}>
                    Đóng phòng
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm" disabled={busy}>
                <LogOutIcon className="size-4" />
                Rời phòng
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Rời phòng hiện tại?</AlertDialogTitle>
                <AlertDialogDescription>
                  Bạn sẽ rời vị trí đang chơi. Để quay lại, hãy tham gia lại
                  bằng mã phòng.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Ở lại</AlertDialogCancel>
                <AlertDialogAction onClick={onLeave}>
                  Rời phòng
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </header>
  )
}
