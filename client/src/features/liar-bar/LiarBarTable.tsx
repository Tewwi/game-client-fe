"use client"

import { useEffect, useState } from "react"
import { EyeIcon, HeartCrackIcon, RotateCcwIcon, ShieldAlertIcon, SparklesIcon, TrophyIcon, UserIcon } from "lucide-react"
import { Timer } from "@/components/room/Timer"
import { Button } from "@/components/ui/button"
import type { PenaltyMode, Rank } from "./types"
import { LiarBarCard } from "./LiarBarCard"
import { LiarBarPlayerSeat } from "./LiarBarPlayerSeat"
import { LiarBarShowdown } from "./LiarBarShowdown"
import { LiarBarRouletteChamber } from "./LiarBarRouletteChamber"
import styles from "./liar-bar.module.css"

interface LiarBarTableProps {
  round: number
  target: Exclude<Rank, "Joker">
  penaltyMode: PenaltyMode
  phase: "playing" | "revealing" | "finished"
  deadline: number
  clockOffsetMs: number
  recovering: boolean
  players: Array<{
    id: string
    seat: number
    alive: boolean
    lives: number
    chamber: number
    cardCount: number
    hand?: Rank[]
  }>
  members: Array<{
    id: string
    name: string
    seat: number
    ready: boolean
    online: boolean
    member: boolean
  }>
  turnId: string
  viewerId?: string
  hostId?: string | null
  lastPlay: { playerId: string; cardCount: number } | null
  // Interactive hand & actions
  hand: Rank[]
  selected: number[]
  onCardClick: (index: number) => void
  onPlay: () => void
  onChallenge: () => void
  onRematch?: () => void
  myTurn: boolean
  busy: boolean
  isHost: boolean
  reveal?: {
    play: { playerId: string; cards: Rank[] }
    challengerId: string
    loserId: string
    eliminated: boolean
    nextId: string | null
  }
  winner?: { id: string; name: string } | null
}

export function LiarBarTable({
  round,
  target,
  penaltyMode,
  phase,
  deadline,
  clockOffsetMs,
  recovering,
  players,
  members,
  turnId,
  viewerId,
  hostId,
  lastPlay,
  hand,
  selected,
  onCardClick,
  onPlay,
  onChallenge,
  onRematch,
  myTurn,
  busy,
  isHost,
  reveal,
  winner,
}: LiarBarTableProps) {
  const ownPlayer = players.find((p) => p.id === viewerId)
  const opponents = players.filter((p) => p.id !== viewerId)
  const lastPlayer = members.find((m) => m.id === lastPlay?.playerId)
  const currentTurnPlayer = members.find((m) => m.id === turnId)
  const isMyTurn = viewerId === turnId

  // Blood loss / Damage state
  const isViewerLoser = Boolean(reveal && viewerId && reveal.loserId === viewerId)
  const isAnyoneDamaged = Boolean(reveal && (penaltyMode === "three-lives" || reveal.eliminated))

  // Target Showcase Intro state (shows when entering room or when round/target changes)
  const [showTargetIntro, setShowTargetIntro] = useState(true)

  useEffect(() => {
    setShowTargetIntro(true)
    const timer = setTimeout(() => {
      setShowTargetIntro(false)
    }, 2800)
    return () => clearTimeout(timer)
  }, [round, target])

  // Unique key to trigger the scale-down drop animation whenever someone plays
  const lastPlayKey = lastPlay
    ? `${lastPlay.playerId}-${lastPlay.cardCount}-${round}-${lastPlayer?.name}`
    : "no-play"

  // Calculate handheld fan curve for viewer's cards
  const totalCards = hand.length
  const getFanTransform = (index: number, isSelected: boolean) => {
    if (totalCards <= 1) {
      return {
        transform: isSelected ? "translateY(-24px) scale(1.05)" : "translateY(0px)",
        zIndex: isSelected ? 40 : 10,
      }
    }
    const center = (totalCards - 1) / 2
    const offset = index - center
    const rotDeg = offset * (totalCards > 4 ? 3.5 : 4.5)
    const archY = Math.pow(Math.abs(offset), 1.5) * 3

    if (isSelected) {
      return {
        transform: `translateY(-24px) rotate(0deg) scale(1.06)`,
        zIndex: 40 + index,
      }
    }

    return {
      transform: `translateY(${archY}px) rotate(${rotDeg}deg)`,
      zIndex: 10 + index,
    }
  }

  return (
    <div
      className={`relative flex min-h-[570px] flex-col justify-between overflow-hidden rounded-[32px] sm:rounded-[48px] border-4 p-3 sm:p-5 shadow-2xl transition-all duration-300 ${
        isViewerLoser
          ? `border-red-600 ${styles.damageShake}`
          : "border-amber-950/60"
      } ${styles.feltTable}`}
    >
      {/* Table Inner Felt Oval Inset */}
      <div
        className={`pointer-events-none absolute inset-2.5 rounded-[26px] sm:rounded-[42px] border transition-colors duration-300 ${
          isViewerLoser ? "border-red-500/50" : "border-amber-500/20"
        }`}
      />

      {/* FULL-TABLE RED DAMAGE VIGNETTE FLASH (When Viewer loses health) */}
      {isViewerLoser && <div className={styles.damageFlashOverlay} />}

      {/* FLOATING TOP DAMAGE WARNING BANNER */}
      {isViewerLoser && (
        <div className="pointer-events-none absolute top-12 inset-x-4 z-40 flex items-center justify-center">
          <div
            className={`flex items-center gap-2 rounded-2xl border-2 border-red-500 bg-red-950/95 px-5 py-2.5 font-black text-xs sm:text-sm text-white shadow-2xl backdrop-blur-md ${styles.popBadge}`}
          >
            <HeartCrackIcon className="size-5 text-red-400 animate-bounce" />
            <span>
              {penaltyMode === "three-lives"
                ? "BẠN ĐÃ TỐ SAI VÀ BỊ MẤT 1 MẠNG! (-1 ❤️)"
                : reveal?.eliminated
                  ? "BẠN ĐÃ BỊ BẮN TRÚNG VÀ BỊ LOẠI!"
                  : "BẠN PHẢI BÓP CÒ ROULETTE!"}
            </span>
          </div>
        </div>
      )}

      {/* TARGET CARD SHOWCASE INTRO OVERLAY (Khi vừa mới vào hoặc đổi vòng) */}
      {showTargetIntro && phase !== "finished" && (
        <div
          onClick={() => setShowTargetIntro(false)}
          className={`absolute inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-black/75 p-4 backdrop-blur-md ${styles.targetBackdrop}`}
        >
          <div
            className={`relative flex flex-col items-center rounded-3xl border-2 border-amber-400 bg-gradient-to-b from-[#1f1917] via-[#151110] to-[#0d0a09] p-6 text-center shadow-2xl ${styles.targetShowcase}`}
          >
            <div className="flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 font-mono text-xs font-black uppercase tracking-widest text-amber-300 border border-amber-500/30">
              <SparklesIcon className="size-3.5" /> MỤC TIÊU VÒNG {round}
            </div>

            <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-black text-amber-100">
              LÁ BÀI MỤC TIÊU: {target}
            </h2>
            <p className="mt-0.5 text-xs text-amber-200/70">
              {target === "A" ? "ÁT (ACE)" : target === "K" ? "VUA (KING)" : "HẬU (QUEEN)"}
            </p>

            {/* Big Showcase Card */}
            <div className="my-4 rounded-2xl p-1 bg-gradient-to-br from-amber-400/50 to-transparent shadow-2xl scale-110">
              <LiarBarCard rank={target} size="lg" isTarget />
            </div>

            <p className="max-w-xs text-xs font-medium text-amber-100/90 leading-relaxed">
              Mọi lượt cược trong vòng này phải tuyên bố là lá <strong>{target}</strong> (hoặc Joker). Hãy cược thật hoặc lừa đối thủ!
            </p>

            <span className="mt-3 text-[10px] text-amber-400/60 uppercase tracking-wider font-semibold">
              (Bấm vào bất kỳ đâu để bắt đầu)
            </span>
          </div>
        </div>
      )}

      {/* TOP HEADER: Table Title, Round, Mode & Timer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5 px-2">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-widest text-amber-400">
            VÒNG {round}
          </span>
          <span className="text-white/30">·</span>
          <div className="flex items-center gap-1.5">
            <span className="text-xs sm:text-sm font-bold text-white">
              Mục tiêu: <strong className="text-amber-300 font-black">Lá {target}</strong>
            </span>
            <button
              type="button"
              onClick={() => setShowTargetIntro(true)}
              title="Xem lại mục tiêu vòng"
              className="rounded-full bg-amber-500/20 p-1 text-amber-300 hover:bg-amber-500/30 transition-colors"
            >
              <EyeIcon className="size-3" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-block rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-mono text-amber-200/80 border border-white/10">
            {penaltyMode === "roulette" ? "Roulette" : "Ba Mạng"}
          </span>

          {phase !== "finished" && !recovering && (
            <div className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1 border border-white/10 shadow-inner">
              <span className="text-[10px] font-medium uppercase tracking-wider text-amber-200/70">
                Lượt:
              </span>
              <span className="font-mono text-xs sm:text-sm font-bold text-amber-300">
                <Timer deadlineAt={deadline + clockOffsetMs} />
              </span>
            </div>
          )}
        </div>
      </div>

      {/* OPPONENTS AREA (Top Flank of the Oval Table) */}
      <div className="relative z-10 my-1 px-1">
        <div className="grid gap-2 sm:gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {(opponents.length > 0 ? opponents : players).map((player) => {
            const member = members.find((item) => item.id === player.id)
            const isLoser = Boolean(reveal && reveal.loserId === player.id)
            return (
              <LiarBarPlayerSeat
                key={player.id}
                player={player}
                member={member}
                isViewer={player.id === viewerId}
                isHost={player.id === hostId}
                isTurn={player.id === turnId && phase === "playing"}
                penaltyMode={penaltyMode}
                isLoser={isLoser}
                revealEliminated={reveal?.eliminated}
              />
            )
          })}
        </div>
      </div>

      {/* CENTER ARENA: Circular Turn Arc, Target Coaster & The Pot */}
      <div className="relative z-10 my-auto flex flex-col items-center justify-center py-2">
        {/* If in REVEALING phase: Show Showdown */}
        {phase === "revealing" && reveal ? (
          <div className="w-full max-w-xl my-1">
            <LiarBarShowdown
              reveal={reveal}
              members={members}
              target={target}
              penaltyMode={penaltyMode}
              viewerId={viewerId}
            />
          </div>
        ) : phase === "finished" ? (
          /* If in FINISHED phase: Show Victory Banner */
          <div className={`w-full max-w-md my-2 rounded-2xl border-2 border-amber-500/60 bg-black/70 p-5 text-center backdrop-blur-md shadow-2xl ${styles.victory}`}>
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-amber-400 text-black shadow-lg">
              <TrophyIcon className="size-6" />
            </div>
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <SparklesIcon className="size-3.5 text-amber-400" />
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
                Chiến Thắng Chung Cuộc
              </span>
            </div>
            <h2 className="mt-1 text-lg sm:text-xl font-black text-white">
              {winner ? `${winner.name} đã sống sót cuối cùng!` : "Trận đấu kết thúc!"}
            </h2>
            {isHost && onRematch && (
              <Button
                size="sm"
                className="mt-3 font-bold bg-amber-400 hover:bg-amber-500 text-black shadow-md"
                disabled={busy || recovering}
                onClick={onRematch}
              >
                <RotateCcwIcon className="mr-1.5 size-3.5" /> Chơi ván mới (Rematch)
              </Button>
            )}
          </div>
        ) : (
          /* Normal PLAYING phase: Circular Turn Arc with Target & Played Pile */
          <div className="relative flex flex-col items-center justify-center">
            {/* Glowing Turn Indicator Circle Arc */}
            <div className="relative flex items-center justify-center rounded-full p-4 sm:p-6 border border-white/10 bg-black/30 backdrop-blur-xs shadow-inner">
              {/* Circular colored arc ring */}
              <div
                className={`absolute inset-0 rounded-full border-2 transition-all duration-500 ${
                  isMyTurn
                    ? "border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.4)] animate-pulse"
                    : "border-emerald-500/40"
                }`}
              />

              <div className="flex items-center gap-6 sm:gap-8">
                {/* Target Coaster with Continuous Golden Glow */}
                <div className="flex flex-col items-center">
                  <span className="mb-1 text-[9px] font-bold uppercase tracking-wider text-amber-400/90">
                    Mục tiêu
                  </span>
                  <div className={`relative rounded-xl p-0.5 bg-gradient-to-br from-amber-500/40 to-transparent shadow-lg ${styles.targetGlowPulse}`}>
                    <LiarBarCard rank={target} size="sm" isTarget />
                  </div>
                </div>

                {/* The Pot: Played Cards Pile WITH SCALE-UP THEN SCALE-DOWN DROP EFFECT */}
                <div className="flex flex-col items-center min-w-[70px]">
                  <span className="mb-1 text-[9px] font-bold uppercase tracking-wider text-amber-200/70">
                    Bài đã cược
                  </span>

                  {lastPlay ? (
                    <div
                      key={lastPlayKey}
                      className={`relative flex items-center justify-center h-16 w-12 sm:h-20 sm:w-16 ${styles.betCardDrop}`}
                    >
                      {Array.from({ length: lastPlay.cardCount }).map((_, index) => {
                        const rot = (index - (lastPlay.cardCount - 1) / 2) * 7
                        const offsetX = (index - (lastPlay.cardCount - 1) / 2) * 8
                        return (
                          <div
                            key={index}
                            className="absolute transition-transform duration-200 shadow-xl"
                            style={{
                              transform: `translateX(${offsetX}px) rotate(${rot}deg)`,
                              animationDelay: `${index * 50}ms`,
                            }}
                          >
                            <LiarBarCard
                              faceDown
                              size="sm"
                              className={styles.betCardDrop}
                              style={{ animationDelay: `${index * 60}ms` }}
                            />
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="flex h-16 w-12 sm:h-20 sm:w-14 items-center justify-center rounded-lg border border-dashed border-white/20 bg-black/20 text-center p-1">
                      <span className="text-[10px] text-white/40 font-medium">
                        Chưa có bài
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Turn Message Pill & Last Play Notification */}
            <div className="mt-2 flex flex-col items-center gap-1">
              {lastPlay && (
                <div
                  key={`play-note-${lastPlayKey}`}
                  className={`rounded-full bg-amber-500/20 px-3 py-0.5 text-[11px] font-bold text-amber-300 border border-amber-500/30 shadow-sm ${styles.popBadge}`}
                >
                  ⚡ {lastPlayer?.name ?? "Người trước"} vừa cược {lastPlay.cardCount} lá úp!
                </div>
              )}

              <div className="rounded-full bg-black/60 px-3.5 py-1 text-center text-xs backdrop-blur-md border border-white/10 shadow-md">
                {isMyTurn ? (
                  <span className="font-bold text-amber-300">
                    ⭐ Lượt của bạn: Hãy cược bài hoặc Thách đấu!
                  </span>
                ) : (
                  <span className="text-white/80">
                    Chờ <strong className="text-amber-300">{currentTurnPlayer?.name ?? "đối thủ"}</strong> ra bài...
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM AREA: "Cầm bài lên tay" - Handheld Fan of Cards */}
      {ownPlayer?.alive && phase === "playing" && (
        <div className="relative z-10 mt-1 flex flex-col items-center">
          {/* Viewer Player Pill Badge */}
          <div
            className={`flex items-center gap-2.5 rounded-full px-4 py-1 border backdrop-blur-md shadow-md mb-2 transition-all ${
              isViewerLoser
                ? "bg-red-950/80 border-red-500 text-white ring-2 ring-red-500 animate-pulse"
                : "bg-black/70 border-white/15"
            }`}
          >
            <div
              className={`flex size-5 items-center justify-center rounded-full text-[10px] font-black ${
                isViewerLoser
                  ? "bg-red-600 text-white"
                  : "bg-primary text-primary-foreground"
              }`}
            >
              <UserIcon className="size-3" />
            </div>
            <span className="font-bold text-xs text-white">
              Bạn ({hand.length} lá)
            </span>
            <span className="text-white/30">·</span>
            <LiarBarRouletteChamber
              mode={penaltyMode}
              chamber={ownPlayer.chamber}
              lives={ownPlayer.lives}
              alive={ownPlayer.alive}
              compact
            />
            <span className="text-white/30">·</span>
            <span className="text-[11px] font-semibold text-amber-300">
              Đã chọn: {selected.length}/3
            </span>
          </div>

          {/* Handheld Fan of Cards ("Cầm lên tay") */}
          <div className="relative flex items-center justify-center -space-x-4 sm:-space-x-5 px-4 pt-6 pb-2 overflow-visible">
            {hand.map((rank: Rank, index) => {
              const isSelected = selected.includes(index)
              const fanStyle = getFanTransform(index, isSelected)

              return (
                <div
                  key={`${round}-${index}`}
                  style={fanStyle}
                  className={`${styles.handCard} hover:z-30 cursor-pointer`}
                  onClick={() => onCardClick(index)}
                >
                  <LiarBarCard
                    rank={rank}
                    size="md"
                    selected={isSelected}
                    disabled={!myTurn || busy}
                  />
                </div>
              )
            })}
          </div>

          {/* Action Control Buttons */}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            <Button
              size="sm"
              disabled={!myTurn || busy || selected.length < 1}
              onClick={onPlay}
              className={`font-bold h-9 px-4 rounded-xl ${styles.actionButton} ${
                myTurn && selected.length >= 1
                  ? "bg-amber-400 hover:bg-amber-500 text-black shadow-lg ring-2 ring-amber-300/60"
                  : ""
              }`}
            >
              {selected.length > 0
                ? `Cược ${selected.length} lá (${target})`
                : "Chọn 1–3 lá"}
            </Button>

            <Button
              size="sm"
              variant="outline"
              disabled={!myTurn || busy || !lastPlay}
              onClick={onChallenge}
              className={`font-bold h-9 px-4 rounded-xl ${styles.actionButton} ${
                myTurn && lastPlay
                  ? "border-red-500 text-red-400 hover:bg-red-500/20 hover:text-red-300 ring-1 ring-red-500/50 bg-red-950/40"
                  : "border-white/20 text-white/50"
              }`}
            >
              <ShieldAlertIcon className="mr-1.5 size-3.5" /> Thách đấu (Liar!)
            </Button>
          </div>
        </div>
      )}

      {/* If Eliminated */}
      {!ownPlayer?.alive && ownPlayer && (
        <div className="relative z-10 mt-2 rounded-xl border border-destructive/40 bg-destructive/15 p-2.5 text-center text-xs text-destructive font-semibold">
          💀 Bạn đã bị loại! Đang tiếp tục theo dõi diễn biến ván đấu.
        </div>
      )}
    </div>
  )
}
