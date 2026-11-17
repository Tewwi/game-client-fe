"use client"

import { CheckIcon, CopyIcon, CrownIcon, DicesIcon, ShieldIcon, UsersIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import type { PenaltyMode } from "./types"
import styles from "./liar-bar.module.css"

interface LiarBarLobbyViewProps {
  code: string
  hostId: string | null
  viewerId?: string
  members: Array<{
    id: string
    name: string
    seat: number | null
    ready: boolean
    online: boolean
    member: boolean
  }>
  penaltyMode: PenaltyMode
  attached: boolean
  busy: boolean
  recovering: boolean
  onReady: (ready: boolean) => void
  onStart: () => void
  onConfigure: (mode: PenaltyMode) => void
}

export function LiarBarLobbyView({
  code,
  hostId,
  viewerId,
  members,
  penaltyMode,
  attached,
  busy,
  recovering,
  onReady,
  onStart,
  onConfigure,
}: LiarBarLobbyViewProps) {
  const isHost = Boolean(viewerId && hostId === viewerId)
  const viewer = members.find((m) => m.id === viewerId)
  const players = members.filter((m) => m.seat !== null)
  const spectators = members.filter((m) => m.seat === null)
  const allReady = players.length >= 2 && players.every((m) => m.ready)
  const [copied, setCopied] = useState(false)

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast.success(`Đã sao chép mã phòng ${code}!`)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Không sao chép được mã phòng.")
    }
  }

  // Create 4 slots for the table
  const maxSeats = 4
  const seats = Array.from({ length: maxSeats }).map((_, index) => {
    return members.find((m) => m.seat === index) ?? null
  })

  return (
    <section className={`${styles.lobbyLayout} game-lobby rounded-2xl border border-border bg-card p-5 sm:p-7`}>
      {/* Header & Room Code Share */}
      <div className={`${styles.lobbyHeader} flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5`}>
        <div>
          <span className="text-sm font-medium text-muted-foreground">
            Sảnh chờ
          </span>
          <h1 className="font-sans text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Bàn chơi Liar Bar
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Cần 2–4 người chơi. Tất cả người chơi sẵn sàng thì chủ phòng có thể bắt đầu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void copyCode()}
          className="flex items-center gap-2 rounded-xl border border-border/80 bg-background/80 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent/20"
        >
          <span className="text-xs text-muted-foreground uppercase font-mono">
            Mã phòng:
          </span>
          <span className="font-mono text-base font-bold text-amber-500">
            {code}
          </span>
          {copied ? (
            <CheckIcon className="size-4 text-emerald-500" />
          ) : (
            <CopyIcon className="size-4 text-muted-foreground" />
          )}
        </button>
      </div>

      {/* 4 Player Seats Grid */}
      <div className={styles.lobbyPlayers}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <UsersIcon className="size-4" /> Danh sách người chơi ({players.length}/4)
          </span>
          <span>{allReady ? "Đủ điều kiện bắt đầu!" : "Chờ sẵn sàng..."}</span>
        </div>

        <div className="grid gap-3">
          {seats.map((member, index) => {
            if (member) {
              const isYou = member.id === viewerId
              const isCurrentHost = member.id === hostId

              return (
                <div
                  key={member.id}
                  className={`flex items-center justify-between rounded-xl border p-3.5 transition-all ${
                    member.ready
                      ? "border-emerald-500/40 bg-emerald-500/5 shadow-xs"
                      : "border-border/80 bg-background"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-full font-bold text-sm uppercase ${
                        member.ready
                          ? "bg-emerald-500 text-white"
                          : "bg-secondary text-secondary-foreground"
                      }`}
                    >
                      {member.name.slice(0, 2).toUpperCase()}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-sm">
                          {member.name}
                        </span>
                        {isYou && (
                          <span className="rounded bg-primary/20 px-1.5 py-0.2 text-[10px] font-bold text-primary">
                            BẠN
                          </span>
                        )}
                        {isCurrentHost && (
                          <span className="flex items-center gap-0.5 rounded bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-bold text-amber-500">
                            <CrownIcon className="size-2.5" /> HOST
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Ghế #{index + 1} · {member.online ? "Trực tuyến" : "Mất mạng"}
                      </span>
                    </div>
                  </div>

                  <div>
                    {member.ready ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckIcon className="size-3" /> Sẵn sàng
                      </span>
                    ) : (
                      <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {member.online ? "Đang chờ" : "Offline"}
                      </span>
                    )}
                  </div>
                </div>
              )
            }

            return (
              <div
                key={`empty-${index}`}
                className="flex items-center justify-between rounded-xl border border-dashed border-border/60 bg-muted/20 p-3.5 text-muted-foreground"
              >
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-xs font-mono">
                    #{index + 1}
                  </div>
                  <span className="text-xs font-medium">
                    Ghế trống (Đang chờ người chơi...)
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {spectators.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Khán giả ({spectators.length}): {spectators.map((person) => person.name).join(", ")}
        </p>
      )}

      {/* Host Settings: Mode Selection */}
      {isHost ? (
        <div className={`${styles.lobbySettings} rounded-xl bg-muted/30 p-4 sm:p-5`}>
          <div className="mb-4 flex flex-col items-start gap-1.5">
            <h2 className="text-sm font-semibold text-foreground">
              Chế độ phạt
            </h2>
            <p className="text-xs text-muted-foreground">Chủ phòng chọn chế độ cho cả bàn.</p>
            <span className="text-[11px] text-muted-foreground">
              Đổi chế độ sẽ đặt lại trạng thái sẵn sàng
            </span>
          </div>

          <div className="grid gap-3">
            <button
              type="button"
              disabled={!attached || busy || recovering}
              onClick={() => onConfigure("roulette")}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                penaltyMode === "roulette"
                  ? "border-amber-500 bg-amber-500/10 shadow-xs"
                  : "border-border/60 bg-background hover:bg-muted/40"
              }`}
            >
              <DicesIcon className="mt-0.5 size-5 shrink-0 text-amber-500" />
              <div>
                <p className="font-semibold text-sm">Cò quay Roulette</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Mỗi người một ổ 6 buồng đạn riêng. Thua thách đấu phải bóp cò, buồng đạn tăng dần độ nguy hiểm!
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={!attached || busy || recovering}
              onClick={() => onConfigure("three-lives")}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                penaltyMode === "three-lives"
                  ? "border-amber-500 bg-amber-500/10 shadow-xs"
                  : "border-border/60 bg-background hover:bg-muted/40"
              }`}
            >
              <ShieldIcon className="mt-0.5 size-5 shrink-0 text-amber-500" />
              <div>
                <p className="font-semibold text-sm">Ba Mạng Sống</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Mỗi người khởi đầu với 3 mạng sống. Thua một lượt thách đấu sẽ mất đi 1 mạng cho đến khi bị loại.
                </p>
              </div>
            </button>
          </div>
        </div>
      ) : (
        <div className={`${styles.lobbySettings} rounded-xl bg-muted/30 px-4 py-5 text-sm text-muted-foreground flex flex-wrap items-center justify-between gap-3 self-start`}>
          <span>Chế độ trận đấu:</span>
          <span className="font-semibold text-foreground">
            {penaltyMode === "roulette" ? "Cò quay Roulette" : "Ba Mạng Sống"}
          </span>
        </div>
      )}

      {/* Action Buttons: Ready & Start */}
      <div className={`${styles.lobbyActions} flex flex-wrap items-center gap-3 border-t border-border pt-5`}>
        {viewer && viewer.seat !== null && <Button
          size="lg"
          variant={viewer?.ready ? "outline" : "default"}
          disabled={!attached || busy || recovering || !viewer}
          onClick={() => onReady(!viewer?.ready)}
          className={`min-w-[140px] grow sm:grow-0 font-bold ${
            !viewer?.ready ? "bg-amber-500 hover:bg-amber-600 text-black" : ""
          }`}
        >
          {viewer?.ready ? "Hủy sẵn sàng" : "Sẵn sàng ngay"}
        </Button>}

        {isHost && (
          <Button
            size="lg"
            disabled={
              !attached ||
              busy ||
              recovering ||
              players.length < 2 ||
              !allReady
            }
            onClick={onStart}
            className="min-w-[140px] font-bold bg-primary hover:bg-primary/90"
          >
            Bắt đầu ván bài
          </Button>
        )}

        {isHost && (!allReady || players.length < 2) && (
          <span className="text-xs text-muted-foreground">
            {players.length < 2
              ? "Cần ít nhất 2 người chơi để bắt đầu."
              : "Đang chờ tất cả thành viên bấm Sẵn sàng."}
          </span>
        )}
      </div>
    </section>
  )
}

