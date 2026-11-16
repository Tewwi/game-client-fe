"use client"

import { AlertTriangleIcon, CheckCircle2Icon, ShieldAlertIcon, SkullIcon, SparklesIcon } from "lucide-react"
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
}

export function LiarBarShowdown({
  reveal,
  members,
  target,
  penaltyMode,
}: LiarBarShowdownProps) {
  const accusedMember = members.find((m) => m.id === reveal.play.playerId)
  const challengerMember = members.find((m) => m.id === reveal.challengerId)
  const loserMember = members.find((m) => m.id === reveal.loserId)

  const accusedName = accusedMember?.name ?? "Người chơi"
  const challengerName = challengerMember?.name ?? "Người thách đấu"
  const loserName = loserMember?.name ?? "Người thua cuộc"

  // Check whether the cards actually conformed to target
  const cards = reveal.play.cards
  const hasBluff = cards.some((c) => c !== target && c !== "Joker")
  const isChallengerWon = hasBluff

  return (
    <div className="relative overflow-hidden rounded-2xl border-2 border-amber-500/60 bg-gradient-to-b from-card via-card/95 to-background p-5 shadow-2xl backdrop-blur-md">
      {/* Dramatic Top Header */}
      <div className="flex items-center justify-between border-b border-border/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-500 ring-1 ring-amber-500/40">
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
          {accusedName} đã tuyên bố đánh {cards.length} lá {target}:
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

      {/* Verdict & Penalty Execution Banner */}
      <div
        className={`mt-4 rounded-xl border p-4 text-center transition-all ${
          isChallengerWon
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

        {/* Penalty details */}
        <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-background/80 px-4 py-2 text-xs font-semibold shadow-inner border border-border">
          {reveal.eliminated ? (
            <div className="flex items-center gap-1.5 text-destructive font-bold">
              <SkullIcon className="size-4 animate-bounce" />
              <span>
                {loserName} {penaltyMode === "roulette" ? "bị bắn trúng và LOẠI KHỎI BÀN!" : "hết mạng và BỊ LOẠI!"}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-foreground">
              <SparklesIcon className="size-4 text-amber-500" />
              <span>
                {penaltyMode === "roulette"
                  ? `${loserName} bóp cò... Cạch! Buồng đạn rỗng và may mắn sống sót!`
                  : `${loserName} bị trừ 1 mạng và tiếp tục ván đấu.`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

