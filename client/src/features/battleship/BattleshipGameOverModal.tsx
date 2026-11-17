"use client"

import { RotateCcwIcon, TrophyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RoomMember } from "./types"

interface BattleshipGameOverModalProps {
  winnerId: string | null
  finishReason: string | null
  rematchVotes: string[]
  myId?: string
  members: RoomMember[]
  onRematch: () => Promise<boolean>
  onLeave: () => void
  busy: boolean
}

export function BattleshipGameOverModal({
  winnerId,
  finishReason,
  rematchVotes,
  myId,
  members,
  onRematch,
  onLeave,
  busy,
}: BattleshipGameOverModalProps) {
  const winner = members.find((m) => m.id === winnerId)
  const isWinner = winnerId === myId
  const hasVotedRematch = myId ? rematchVotes.includes(myId) : false

  const reasonText = (() => {
    switch (finishReason) {
      case "all_ships_sunk":
        return "Toàn bộ hạm đội đối phương đã bị đánh chìm xuống đáy đại dương!"
      case "surrender":
        return "Đối thủ đã đầu hàng rút lui khỏi chiến trường."
      case "timeout":
        return "Hết thời gian lượt bắn!"
      default:
        return "Trận hải chiến đã chính thức phân định thắng bại."
    }
  })()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-cyan-500/40 bg-card p-6 shadow-2xl flex flex-col items-center text-center gap-4 animate-in fade-in zoom-in-95 duration-200">
        <div
          className={`
            size-16 rounded-2xl flex items-center justify-center border
            ${
              isWinner
                ? "bg-amber-500/20 border-amber-500/50 text-amber-400"
                : "bg-cyan-500/20 border-cyan-500/50 text-cyan-400"
            }
          `}
        >
          {isWinner ? (
            <TrophyIcon className="size-8 animate-bounce" />
          ) : (
            <TrophyIcon className="size-8" />
          )}
        </div>

        <div>
          <h2 className="text-2xl font-black tracking-tight text-foreground">
            {isWinner
              ? "HẢI QUÂN TOÀN THẮNG!"
              : winner
              ? `${winner.name.toUpperCase()} CHIẾN THẮNG!`
              : "KẾT THÚC TRẬN ĐẤU"}
          </h2>
          <p className="text-sm text-muted-foreground mt-1.5">{reasonText}</p>
        </div>

        <div className="w-full p-3 rounded-xl bg-muted/40 border border-border text-xs flex justify-between items-center">
          <span className="text-muted-foreground">Yêu cầu đấu lại:</span>
          <span className="font-mono font-bold text-foreground">
            {rematchVotes.length}/2 người đồng ý
          </span>
        </div>

        <div className="flex w-full gap-2.5 pt-2">
          <Button
            onClick={() => void onRematch()}
            disabled={hasVotedRematch || busy}
            className="flex-1 font-bold gap-1.5 bg-cyan-600 hover:bg-cyan-500 text-white"
          >
            <RotateCcwIcon className="size-4" />
            <span>{hasVotedRematch ? "Đã sẵn sàng đấu lại" : "Đấu lại ngay"}</span>
          </Button>

          <Button
            variant="outline"
            onClick={onLeave}
            disabled={busy}
            className="font-bold text-xs"
          >
            Rời phòng
          </Button>
        </div>
      </div>
    </div>
  )
}
