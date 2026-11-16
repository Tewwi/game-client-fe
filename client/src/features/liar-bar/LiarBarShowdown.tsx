"use client"

import { AlertTriangleIcon, CheckCircle2Icon, HeartCrackIcon, ShieldAlertIcon, SkullIcon, SparklesIcon } from "lucide-react"
import type { PenaltyMode, Rank } from "./types"
import { LiarBarCard } from "./LiarBarCard"
import styles from "./liar-bar.module.css"

interface LiarBarShowdownProps {
  reveal: {
    play: { playerId: string; cards: Rank[] }
    challengerId: string
    loserId: string
    eliminated: boolean
    nextId: string | null
  }
  members: Array<{ id: string; name: string }>
  target: Exclude<Rank, "Rank" | "Joker">
  penaltyMode: PenaltyMode
  viewerId?: string
}

export function LiarBarShowdown({
  reveal,
  members,
  target,
  penaltyMode,
  viewerId,
}: LiarBarShowdownProps) {
  const accusedMember = members.find((m) => m.id === reveal.play.playerId)
  const challengerMember = members.find((m) => m.id === reveal.challengerId)
  const loserMember = members.find((m) => m.id === reveal.loserId)

  const isViewerLoser = viewerId === reveal.loserId
  const accusedName = accusedMember?.name ?? "Người chơi"
  const challengerName = challengerMember?.name ?? "Người thách đấu"
  const loserName = isViewerLoser ? "Bạn" : (loserMember?.name ?? "Người thua cuộc")

  // Check whether the cards actually conformed to target
  const cards = reveal.play.cards
  const hasBluff = cards.some((c) => c !== target && c !== "Joker")
  const isChallengerWon = hasBluff

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border-2 p-5 sm:p-6 shadow-2xl backdrop-blur-md transition-all duration-300 ${styles.showdown} ${
        isViewerLoser
          ? "border-red-500 bg-gradient-to-b from-red-950/90 via-black/90 to-card shadow-[0_0_40px_rgba(239,68,68,0.5)]"
          : "border-amber-500/60 bg-gradient-to-b from-card via-card/95 to-background"
      }`}
    >
      {/* Dramatic Top Header */}
      <div className="flex items-center justify-between border-b border-border/80 pb-3">
        <div className="flex items-center gap-2">
          <div
            className={`flex size-9 items-center justify-center rounded-xl ring-1 ${
              isViewerLoser
                ? "bg-red-500/20 text-red-400 ring-red-500/50 animate-pulse"
                : "bg-amber-500/20 text-amber-500 ring-amber-500/40"
            }`}
          >
            <ShieldAlertIcon className="size-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wide text-foreground">
              Màn lật bài thách đấu
            </h2>
            <p className="text-xs text-muted-foreground">
              Mục tiêu bàn: <strong className="text-amber-500">{target}</strong>
            </p>
          </div>
        </div>

        <div className="rounded-full bg-secondary/80 px-3 py-1 text-xs font-medium text-secondary-foreground border border-border">
          {penaltyMode === "roulette" ? "Cò quay Roulette" : "Ba Mạng"}
        </div>
      </div>

      {/* Accuser vs Accused Summary Banner */}
      <div className="my-4 grid grid-cols-2 gap-3 text-center sm:gap-4">
        <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Người thách đấu
          </span>
          <p className="mt-0.5 truncate font-bold text-sm text-foreground">
            {challengerName}
          </p>
        </div>
        <div className="rounded-xl border border-border/60 bg-muted/30 p-2.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Người bị tố cáo
          </span>
          <p className="mt-0.5 truncate font-bold text-sm text-foreground">
            {accusedName}
          </p>
        </div>
      </div>

      {/* Cards Revealed with 3D Flip */}
      <div className="my-4 flex flex-col items-center">
        <p className="mb-3 text-xs font-medium text-muted-foreground">
          {accusedName} đã tuyên bố cược {cards.length} lá {target}:
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {cards.map((card, index) => {
            const isMatch = card === target || card === "Joker"
            return (
              <div
                key={index}
                className={`transition-transform duration-500 ${styles.cardFlip}`}
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <LiarBarCard
                  rank={card}
                  size="md"
                  revealStatus={isMatch ? "match" : "bluff"}
                />
              </div>
            )
          })}
        </div>
      </div>

      {/* Verdict & Blood Loss / Penalty Result Banner */}
      <div
        style={{ animationDelay: `${(cards.length - 1) * 150 + 500}ms` }}
        className={`mt-4 rounded-2xl border p-4 text-center ${styles.verdict} ${
          isViewerLoser
            ? "border-red-500/80 bg-red-950/60 text-red-100 shadow-[inset_0_0_20px_rgba(239,68,68,0.4)]"
            : isChallengerWon
              ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-950 dark:text-emerald-200"
              : "border-amber-500/50 bg-amber-500/10 text-amber-950 dark:text-amber-200"
        }`}
      >
        <div className="flex items-center justify-center gap-2 font-black text-sm uppercase tracking-wider">
          {isChallengerWon ? (
            <>
              <AlertTriangleIcon className="size-4 text-emerald-500" />
              <span>Bắt quả tang nói dối!</span>
            </>
          ) : (
            <>
              <CheckCircle2Icon className="size-4 text-amber-500" />
              <span>Bài thật! Thách đấu thất bại</span>
            </>
          )}
        </div>

        <p className="mt-1 text-xs opacity-90">
          {isChallengerWon
            ? `${accusedName} đã cược bài không hợp lệ và phải chịu phạt!`
            : `${accusedName} hoàn toàn trung thực. ${challengerName} phải chịu phạt!`}
        </p>

        {/* Highlighted Blood Loss / Penalty Execution Display */}
        <div
          className={`mt-3 flex items-center justify-center gap-2 rounded-xl p-2.5 text-xs font-bold border shadow-md ${
            isViewerLoser || reveal.eliminated
              ? "border-red-500/80 bg-red-900/50 text-red-100 animate-pulse"
              : "border-border bg-background/80 text-foreground"
          }`}
        >
          {penaltyMode === "three-lives" ? (
            <div className="flex items-center gap-2 text-red-400">
              <HeartCrackIcon className="size-5 shrink-0 text-red-500 animate-bounce" />
              <span className="text-sm">
                {isViewerLoser
                  ? reveal.eliminated
                    ? "BẠN ĐÃ MẤT MẠNG CUỐI CÙNG VÀ BỊ LOẠI!"
                    : "BẠN ĐÃ BỊ MẤT 1 MẠNG SỐNG (-1 ❤️)!"
                  : reveal.eliminated
                    ? `${loserName} đã mất mạng cuối cùng và BỊ LOẠI!`
                    : `${loserName} bị trừ 1 mạng sống (-1 ❤️)!`}
              </span>
            </div>
          ) : reveal.eliminated ? (
            <div className="flex items-center gap-2 text-destructive font-black">
              <SkullIcon className="size-5 shrink-0 text-red-500 animate-bounce" />
              <span className="text-sm">
                💥 {loserName} BỊ BẮN TRÚNG VÀ LOẠI KHỎI BÀN!
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-foreground">
              <SparklesIcon className="size-4 shrink-0 text-amber-400" />
              <span>
                {loserName} bóp cò Roulette... *Cạch!* Buồng đạn rỗng và sống sót qua lần này!
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
