"use client"

import { TrophyIcon, UsersIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RoomMember, TournamentState } from "./types"
import styles from "./battleship.module.css"

interface BattleshipLobbyViewProps {
  code: string
  isHost: boolean
  myId?: string
  mySeat?: 0 | 1 | null
  members: RoomMember[]
  mode: "classic" | "tournament"
  tournament?: TournamentState | null
  onStartTournament: () => Promise<boolean>
  busy: boolean
}

export function BattleshipLobbyView({
  code,
  isHost,
  myId,
  members,
  mode,
  tournament,
  onStartTournament,
  busy,
}: BattleshipLobbyViewProps) {
  const contestants = members.filter((member) => member.role === "contestant")
  const spectators = members.filter((member) => member.role === "spectator")
  const onlineContestants = contestants.filter((member) => member.online)
  return (
    <section className={styles.lobby}>
      <div className={styles.sectionHeading}>
        <div>
          <h2>
            {mode === "tournament"
              ? "Tập hợp các thuyền trưởng"
              : "Chờ đối thủ lên tàu"}
          </h2>
          <p>
            {mode === "tournament"
              ? "Chủ phòng bắt đầu giải khi các thuyền trưởng đã có mặt."
              : "Mời một người bạn. Khi đủ hai người, cả hai sẽ chuyển sang xếp tàu."}
          </p>
        </div>
        <UsersIcon className="size-6 shrink-0" />
      </div>
      <div className={styles.inviteStrip}>
        <span>Chia sẻ mã phòng</span>
        <strong>{code}</strong>
        <span>hoặc sao chép liên kết ở thanh phía trên.</span>
      </div>
      <div className={styles.seats}>
        {(mode === "tournament"
          ? contestants
          : [
              members.find((member) => member.seat === 0),
              members.find((member) => member.seat === 1),
            ]
        ).map((member, index) => (
          <div
            key={member?.id ?? `empty-${index}`}
            className={`${styles.seat} ${!member ? styles.emptySeat : ""}`}
          >
            <div className={styles.avatar}>
              {member?.name.charAt(0).toUpperCase() ?? "?"}
            </div>
            <div>
              <strong>
                {member
                  ? `${member.name}${member.id === myId ? " (bạn)" : ""}`
                  : "Chưa có đối thủ"}
              </strong>
              <p>
                {member
                  ? member.online
                    ? "Đã có mặt"
                    : "Đang mất kết nối"
                  : "Chờ người chơi tham gia"}
              </p>
            </div>
          </div>
        ))}
      </div>
      {mode === "tournament" && (
        <div className={styles.tournamentControl}>
          <TrophyIcon className="size-6 shrink-0" />
          <p>
            {onlineContestants.length} thuyền trưởng đang kết nối
            {!isHost && ". Chờ chủ phòng bắt đầu giải."}
          </p>
          {isHost && (
            <Button
              className={styles.primaryButton}
              disabled={onlineContestants.length < 2 || busy}
              onClick={() => void onStartTournament()}
            >
              Bắt đầu giải đấu
            </Button>
          )}
        </div>
      )}
      {tournament && (
        <div className={styles.combatFeed}>
          <h3>
            Vòng {tournament.currentRound}/{tournament.totalRounds}
          </h3>
          {tournament.matches.map((match) => (
            <p key={match.id}>
              {match.seat0?.name ?? "Chờ xếp cặp"} vs{" "}
              {match.seat1?.name ?? "Chờ xếp cặp"} ·{" "}
              {match.status === "finished"
                ? "Đã kết thúc"
                : match.status === "playing"
                  ? "Đang đấu"
                  : "Chờ đấu"}
            </p>
          ))}
        </div>
      )}
      {spectators.length > 0 && (
        <p className={styles.hint}>
          Khán giả ({spectators.length}):{" "}
          {spectators.map((member) => member.name).join(", ")}
        </p>
      )}
    </section>
  )
}
