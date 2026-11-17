"use client"

import { SwordsIcon, TrophyIcon, UsersIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { RoomMember, TournamentState } from "./types"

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
  onStartTournament,
  busy,
}: BattleshipLobbyViewProps) {
  const contestants = members.filter((m) => m.role === "contestant")
  const spectators = members.filter((m) => m.role === "spectator")
  const seat0 = members.find((m) => m.seat === 0)
  const seat1 = members.find((m) => m.seat === 1)

  return (
    <div className="flex flex-col gap-6 max-w-4xl mx-auto w-full">
      {/* Lobby Title Header */}
      <div className="flex flex-col items-center text-center gap-2 py-4 border-b border-border/60">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-xs font-semibold">
          <SwordsIcon className="size-3.5 text-cyan-400" />
          <span>Sảnh chờ chiến hạm #{code}</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-foreground">
          {mode === "tournament"
            ? "Giải đấu Hải chiến đỉnh cao"
            : "Trận quyết đấu Hải chiến 1v1"}
        </h2>
        <p className="text-sm text-muted-foreground max-w-md">
          {mode === "tournament"
            ? "Đang chờ chủ phòng chốt danh sách thí sinh và khai mạc giải đấu..."
            : "Đang chờ 2 đô đốc nhập bàn và dàn binh bố trận hạm đội 5 tàu."}
        </p>
      </div>

      {/* Seats Display */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Seat 0 */}
        <div
          className={`
            p-5 rounded-2xl border transition-all flex flex-col gap-3 relative
            ${
              seat0
                ? "bg-card border-cyan-500/40 shadow-md"
                : "bg-muted/20 border-dashed border-border/80"
            }
          `}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-cyan-400 tracking-wider">
              HẠM ĐỘI 1 (GHẾ 0)
            </span>
            {seat0?.online ? (
              <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono">
                <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                ONLINE
              </span>
            ) : null}
          </div>

          {seat0 ? (
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl bg-cyan-900/60 border border-cyan-500/50 flex items-center justify-center font-bold text-lg text-cyan-200">
                {seat0.name[0]?.toUpperCase() ?? "1"}
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-foreground text-base flex items-center gap-1.5">
                  {seat0.name}
                  {seat0.id === myId ? (
                    <span className="text-[10px] text-primary px-1.5 py-0.2 bg-primary/10 rounded">
                      Bạn
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-muted-foreground">
                  {seat0.ready ? "Đã sẵn sàng" : "Đang chuẩn bị..."}
                </span>
              </div>
            </div>
          ) : (
            <div className="h-14 flex items-center justify-center text-sm text-muted-foreground italic">
              Đang đợi người chơi vào ghế...
            </div>
          )}
        </div>

        {/* Seat 1 */}
        <div
          className={`
            p-5 rounded-2xl border transition-all flex flex-col gap-3 relative
            ${
              seat1
                ? "bg-card border-orange-500/40 shadow-md"
                : "bg-muted/20 border-dashed border-border/80"
            }
          `}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-orange-400 tracking-wider">
              HẠM ĐỘI 2 (GHẾ 1)
            </span>
            {seat1?.online ? (
              <span className="flex items-center gap-1.5 text-[11px] text-emerald-400 font-mono">
                <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
                ONLINE
              </span>
            ) : null}
          </div>

          {seat1 ? (
            <div className="flex items-center gap-3">
              <div className="size-11 rounded-xl bg-orange-900/60 border border-orange-500/50 flex items-center justify-center font-bold text-lg text-orange-200">
                {seat1.name[0]?.toUpperCase() ?? "2"}
              </div>
              <div className="flex flex-col">
                <span className="font-bold text-foreground text-base flex items-center gap-1.5">
                  {seat1.name}
                  {seat1.id === myId ? (
                    <span className="text-[10px] text-primary px-1.5 py-0.2 bg-primary/10 rounded">
                      Bạn
                    </span>
                  ) : null}
                </span>
                <span className="text-xs text-muted-foreground">
                  {seat1.ready ? "Đã sẵn sàng" : "Đang chuẩn bị..."}
                </span>
              </div>
            </div>
          ) : (
            <div className="h-14 flex items-center justify-center text-sm text-muted-foreground italic">
              Đang đợi đối thủ vào ghế...
            </div>
          )}
        </div>
      </div>

      {/* Tournament Host Control */}
      {mode === "tournament" && isHost && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-950/20 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <TrophyIcon className="size-5 text-amber-400" />
            <div>
              <div className="font-bold text-sm text-amber-200">
                Bảng đấu Giải đấu (2–16 người)
              </div>
              <div className="text-xs text-amber-300/80">
                Hiện có {contestants.length} thí sinh đã tham gia phòng.
              </div>
            </div>
          </div>
          <Button
            onClick={() => void onStartTournament()}
            disabled={contestants.length < 2 || busy}
            className="bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs"
          >
            Khai mạc giải đấu
          </Button>
        </div>
      )}

      {/* Spectator List */}
      {spectators.length > 0 && (
        <div className="p-4 rounded-xl border border-border bg-card/60 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase">
            <UsersIcon className="size-3.5" />
            <span>Khán giả theo dõi ({spectators.length})</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {spectators.map((spec) => (
              <span
                key={spec.id}
                className="text-xs px-2.5 py-1 rounded-full bg-secondary text-secondary-foreground"
              >
                {spec.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
