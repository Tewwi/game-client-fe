"use client"

import { TrophyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RoomMember } from "./types"
import styles from "./battleship.module.css"

interface BattleshipResultPanelProps {
  winnerId: string | null
  finishReason: string | null
  rematchVotes: string[]
  myId?: string
  members: RoomMember[]
  onRematch: () => Promise<boolean>
  onLeave: () => void
  busy: boolean
  mode?: "classic" | "tournament"
}

// Keep the result in the document so players can inspect the final boards.
export function BattleshipResultPanel({
  winnerId,
  finishReason,
  rematchVotes,
  myId,
  members,
  onRematch,
  onLeave,
  busy,
  mode = "classic",
}: BattleshipResultPanelProps) {
  const winner = members.find((member) => member.id === winnerId)
  const me = members.find((member) => member.id === myId)
  const canRematch =
    mode === "classic" && me?.seat != null && me.role === "contestant"
  const hasVoted = Boolean(myId && rematchVotes.includes(myId))
  const voteCount = rematchVotes.filter((id) =>
    members.some((member) => member.id === id && member.seat !== null)
  ).length
  const reason =
    finishReason === "all_ships_sunk"
      ? "Toàn bộ tàu của hạm đội thua cuộc đã bị đánh chìm."
      : finishReason === "surrender"
        ? "Một người chơi đã đầu hàng."
        : finishReason === "timeout"
          ? "Trận đấu kết thúc do hết thời gian."
          : "Bạn có thể xem lại bàn chơi và các phát bắn bên dưới."
  return (
    <section className={styles.resultPanel} role="status">
      <TrophyIcon className="size-9 shrink-0" />
      <div className={styles.resultText}>
        <h2>
          {winnerId && winnerId === myId
            ? "Bạn đã chiến thắng!"
            : winner
              ? `${winner.name} chiến thắng`
              : "Trận đấu đã kết thúc"}
        </h2>
        <p>{reason}</p>
        {canRematch && <p>{voteCount}/2 người đồng ý đấu lại.</p>}
        {mode === "tournament" && <p>Kết quả được ghi nhận vào giải đấu.</p>}
      </div>
      <div className={styles.resultActions}>
        {canRematch && (
          <Button
            className={styles.primaryButton}
            disabled={busy || hasVoted}
            onClick={() => void onRematch()}
          >
            {hasVoted ? "Đã gửi yêu cầu đấu lại" : "Đấu lại"}
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={onLeave}>
          Rời phòng
        </Button>
      </div>
    </section>
  )
}
