"use client"

import { ArrowLeftIcon, Gamepad2Icon, HistoryIcon, ListChecksIcon, SkipForwardIcon, TrophyIcon } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"

import { GuessEventFeed, type GuessScoreEvent } from "@/components/room/GuessEventFeed"
import { GuessLeaderboard } from "@/components/room/GuessLeaderboard"
import { GuessRoundResults } from "@/components/room/GuessRoundResults"
import { GuessTimer } from "@/components/room/GuessTimer"
import { RoomHeaderBar } from "@/components/room/RoomHeaderBar"
import { ScoreHintCard } from "@/components/room/ScoreHintCard"
import { useUiMode } from "@/components/ui-mode-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { RoomChat } from "@/components/room/RoomChat"
import { formatPoints } from "@/lib/format"
import type { Ack, ChatMessage } from "@/shared/types"

import { AntiSpoilerCard } from "./AntiSpoilerCard"
import { songGuessErrorMessage } from "./error-message"
import { SongGuessAnswerInput } from "./SongGuessAnswerInput"
import { SongGuessLobby } from "./SongGuessLobby"
import { SongGuessPlayer } from "./SongGuessPlayer"
import { SongGuessResult } from "./SongGuessResult"
import type { SongGuessAck, SongGuessChatMessage, SongGuessSnapshot } from "./types"
import { useSongGuessSocket } from "./use-song-guess-socket"
import { useChatSocket } from "./use-chat-socket"

function chatForUi(message: SongGuessChatMessage): ChatMessage {
  return { ...message, sentAt: Date.parse(message.sentAt) }
}

function ackForUi(result: SongGuessAck<SongGuessChatMessage>): Ack<ChatMessage> {
  return result.ok ? { ok: true, data: chatForUi(result.data) } : { ok: false, error: result.error }
}

type SongReveal = NonNullable<SongGuessSnapshot["reveal"]>

export function SongGuessRoomClient({ code }: { code: string }) {
  const router = useRouter()
  const { setRoomChat } = useUiMode()
  const { connected, restoring, sessionError, connectionError, snapshot, clockOffsetMs, sessionEpoch, command, retryConnection, disconnect } =
    useSongGuessSocket(code)
  const chatSession = connected && !restoring && !sessionError && sessionEpoch > 0 && snapshot?.code === code && snapshot.viewer
    ? `${code}:${snapshot.viewer.id}:${sessionEpoch}` : null
  const { messages, status: chatStatus, error: chatError, send: sendChat, history: chatHistory, retry: retryChat } =
    useChatSocket(chatSession, command.chatTicket)
  const [name, setName] = useState("")
  const [joining, setJoining] = useState(false)
  const [answering, setAnswering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sidebarTab, setSidebarTab] = useState<"leaderboard" | "results">("leaderboard")
  const [lastAnswer, setLastAnswer] = useState<{ roundId: string; result: "correct" | "incorrect" } | null>(null)
  const [revealHistory, setRevealHistory] = useState<{ roomCode: string | null; reveals: SongReveal[] }>({
    roomCode: null,
    reveals: [],
  })

  if (snapshot) {
    if (revealHistory.roomCode !== snapshot.code || (snapshot.phase === "lobby" && revealHistory.reveals.length > 0)) {
      setRevealHistory({ roomCode: snapshot.code, reveals: [] })
    } else if (
      snapshot.reveal &&
      !revealHistory.reveals.some((entry) => entry.roundId === snapshot.reveal!.roundId)
    ) {
      setRevealHistory({
        roomCode: snapshot.code,
        reveals: [...revealHistory.reveals, snapshot.reveal],
      })
    }
  }

  const uiMessages = useMemo(() => messages.map(chatForUi), [messages])

  const sendChatForUi = useCallback(
    async (payload: { text: string } | { gifUrl: string }) => ackForUi(await sendChat(payload)),
    [sendChat]
  )

  const leaveRoom = () => {
    disconnect()
    router.push("/game/song-guess")
  }

  const join = async () => {
    setJoining(true)
    const result = await command.join(code, name)
    setJoining(false)
    if (!result.ok) toast.error(songGuessErrorMessage(result.error))
  }

  const runControl = async (action: () => Promise<SongGuessAck>) => {
    if (busy) return
    setBusy(true)
    const result = await action()
    setBusy(false)
    if (!result.ok) {
      toast.error(songGuessErrorMessage(result.error))
      if (["INVALID_PHASE", "ROUND_MISMATCH", "ROUND_REVISION_MISMATCH"].includes(result.error)) void command.sync()
    }
  }

  const submitAnswer = async (answer: string) => {
    if (!snapshot?.round || answering) return false
    const { id, revision } = snapshot.round
    setAnswering(true)
    const result = await command.answer(id, revision, answer)
    setAnswering(false)
    if (!result.ok) {
      toast.error(songGuessErrorMessage(result.error))
      if (["ROUND_MISMATCH", "ROUND_REVISION_MISMATCH", "TOO_LATE", "ALREADY_ANSWERED", "ROUND_PAUSED"].includes(result.error)) {
        void command.sync()
      }
      return false
    }
    setLastAnswer({ roundId: id, result: result.data.correct ? "correct" : "incorrect" })
    if (result.data.correct) {
      toast.success(
        result.data.comboApplied
          ? `Chính xác! Combo ×1.45 — +${formatPoints(result.data.points)}đ`
          : `Chính xác! +${formatPoints(result.data.points)}đ`
      )
    } else if (result.data.matched > 0) {
      toast.info(`Gần đúng! Khớp ${result.data.matched}/${result.data.total} từ — +${formatPoints(result.data.points)}đ`)
    } else {
      toast.info("Chưa đúng. Chờ kết quả vòng nhé.")
    }
    void command.sync()
    return true
  }

  useEffect(() => {
    setRoomChat({
      roomCode: code,
      messages: uiMessages,
      onSendChat: sendChatForUi,
    })
    return () => setRoomChat(null)
  }, [code, uiMessages, sendChatForUi, setRoomChat])

  if (restoring || (!connected && !snapshot && !connectionError)) {
    return <main className="grid min-h-svh place-items-center p-4 text-muted-foreground">Đang kết nối phòng…</main>
  }

  if (!connected && !snapshot && connectionError) {
    return (
      <main className="grid min-h-svh place-items-center gap-3 p-4 text-center">
        <div>
          <p>Không kết nối được với server song-guess.</p>
          <div className="mt-3 flex justify-center gap-2">
            <Button variant="outline" onClick={() => router.push("/game/song-guess")}>
              Quay lại
            </Button>
            <Button onClick={retryConnection}>Thử lại</Button>
          </div>
        </div>
      </main>
    )
  }

  if (!snapshot?.viewer) {
    return (
      <main className="flex min-h-svh items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm space-y-4 rounded-lg border bg-card p-6">
          <div className="flex gap-2">
            <Button size="icon" variant="outline" aria-label="Quay lại" onClick={() => router.push("/game/song-guess")}>
              <ArrowLeftIcon />
            </Button>
            <Button size="icon" variant="outline" aria-label="Trang chủ" onClick={() => router.push("/")}>
              <Gamepad2Icon />
            </Button>
          </div>
          <h1 className="text-xl font-semibold">Vào phòng {code}</h1>
          <p className="text-sm text-muted-foreground">Nhập tên để tham gia đoán bài hát.</p>
          {sessionError ? <p className="text-sm text-destructive">{songGuessErrorMessage(sessionError)}</p> : null}
          <Input
            value={name}
            maxLength={24}
            placeholder="Tên của bạn"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void join()
            }}
          />
          <Button className="w-full" disabled={!connected || joining || name.trim().length < 2} onClick={() => void join()}>
            {joining ? "Đang tham gia…" : "Tham gia"}
          </Button>
        </div>
      </main>
    )
  }

  const viewer = snapshot.viewer
  const round = snapshot.round
  const reveal = snapshot.reveal
  const phase = snapshot.phase
  const canAnswer = connected && phase === "playing" && Boolean(round) && !round?.viewerAnswered && !answering
  const canChat = chatStatus === "connected"
  const roundStartedAt = round ? Date.parse(round.startedAt) + clockOffsetMs : undefined
  const deadlineAt = round ? Date.parse(round.deadlineAt) + clockOffsetMs : 0
  const roundNumber = round?.roundNumber ?? reveal?.roundNumber ?? 0
  const totalRounds = round?.totalRounds ?? snapshot.config.totalRounds ?? reveal?.roundNumber ?? 0
  const topScore = snapshot.participants.reduce((max, participant) => Math.max(max, participant.score ?? 0), 0)
  const viewerStreak = snapshot.participants.find((participant) => participant.id === viewer.id)?.streak ?? 0
  const answerInputResult = round && lastAnswer?.roundId === round.id ? lastAnswer.result : null
  const showActiveGame = ["countdown", "playing", "settling", "roundReveal", "paused"].includes(phase)
  const pastReveals = [...revealHistory.reveals]
    .filter((entry) => entry.roundId !== (phase === "roundReveal" ? reveal?.roundId : undefined))
    .reverse()
  const feedEvents: GuessScoreEvent[] = revealHistory.reveals.flatMap((entry) =>
    entry.results.map((result) => ({
      id: `${entry.roundId}-${result.participantId}`,
      roundNumber: entry.roundNumber,
      participantName: result.participantName,
      isCorrect: result.correct,
      points: result.points,
      matched: result.matched,
      total: result.total,
      comboApplied: result.comboApplied,
    }))
  )

  const chat = (height: string) => (
    <div className={`${height} min-h-0 w-full`}>
      <RoomChat
        messages={uiMessages}
        viewerId={viewer.id}
        connected={canChat}
        disabled={!canChat}
        onSend={async (text) => sendChatForUi({ text })}
        onSendGif={async (gifUrl) => sendChatForUi({ gifUrl })}
        status={chatStatus}
        error={chatError}
        onRetry={retryChat}
        onHistory={() => void chatHistory()}
      />
    </div>
  )

  return (
    <main className="min-h-svh bg-background text-foreground">
      <RoomHeaderBar
        code={snapshot.code}
        roomPath={`/song-guess/room/${snapshot.code}`}
        connected={connected}
        onlineCount={snapshot.participants.filter((person) => person.isOnline).length}
        isHost={viewer.isHost}
        onLeave={leaveRoom}
        leaveLabel="Tạm rời phòng"
        leaveDescription="Kết nối sẽ ngắt. Phiên chơi vẫn được lưu để bạn quay lại phòng này."
        extraBadges={
          <>
            <span className="badge-pill">
              <span className="label-mono text-micro !text-inherit">
                ROUND {roundNumber}/{totalRounds}
              </span>
            </span>
            <span className="badge-pill hidden sm:inline-flex">
              <span className="label-mono text-micro !text-inherit">ĐOÁN TÊN BÀI HÁT</span>
            </span>
          </>
        }
        trailing={
          <>
            <span className="badge-pill hidden md:inline-flex">
              <span className="label-mono text-micro">Top Score:</span>
              <span className="text-tiny font-semibold tabular-nums">{formatPoints(topScore)}đ</span>
            </span>
            {round && phase === "playing" ? <GuessTimer deadlineAt={deadlineAt} /> : null}
          </>
        }
      />

      {sessionError ? (
        <p className="mx-auto max-w-3xl p-4 text-sm text-destructive">
          Phiên đã mở ở tab khác hoặc cần kết nối lại.{" "}
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            Kết nối lại
          </Button>
        </p>
      ) : null}

      {phase === "lobby" ? (
        <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-8 pt-5 sm:px-6">
          <SongGuessLobby
            snapshot={snapshot}
            canStart={connected && !busy}
            onStart={() => void runControl(command.start)}
            onLeave={leaveRoom}
          />
          {chat("h-96")}
        </div>
      ) : null}

      {showActiveGame ? (
        <section className="mx-auto grid w-full max-w-[84rem] min-w-0 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-4">
            {round && phase === "playing" ? (
              <SongGuessPlayer
                key={`${round.id}-${round.revision}`}
                mediaUrl={round.mediaUrl}
                startPercent={snapshot.config.startPercent}
                playbackElapsedMs={round.playbackElapsedMs}
                answerTimeSeconds={snapshot.config.answerTimeSeconds}
                hiddenUnlessBlocked
              />
            ) : null}

            {phase === "countdown" ? (
              <p className="rounded-lg border bg-card p-3 text-center text-sm text-muted-foreground">
                Vòng {roundNumber} sắp bắt đầu…
              </p>
            ) : null}
            {phase === "settling" ? (
              <p className="rounded-lg border bg-card p-3 text-center text-sm text-muted-foreground">
                Đang tổng kết câu trả lời…
              </p>
            ) : null}
            {phase === "paused" ? (
              <p className="rounded-lg border bg-card p-3 text-center text-sm text-muted-foreground">
                Phòng đang tạm dừng.
              </p>
            ) : null}

            <div key={round ? `${round.id}-guess` : `reveal-${reveal?.roundId ?? "idle"}`} className="grid gap-4 sm:grid-cols-2">
              <ScoreHintCard
                answerTimeSeconds={snapshot.config.answerTimeSeconds}
                startedAt={roundStartedAt}
                deadlineAt={round ? deadlineAt : undefined}
                streak={viewerStreak}
                comboStreakEnabled={snapshot.config.comboStreakEnabled}
                disabled={!canAnswer}
                reveal={
                  phase === "roundReveal" && reveal
                    ? {
                        roundNumber: reveal.roundNumber,
                        songName: reveal.displayName,
                        resourceUrl: reveal.resourceUrl,
                        results: reveal.results,
                        viewerId: viewer.id,
                        viewerPoints: reveal.viewerPoints,
                        viewerCorrect: reveal.viewerCorrect,
                      }
                    : null
                }
              >
                <SongGuessAnswerInput
                  key={round?.id ?? reveal?.roundId ?? "idle"}
                  disabled={!canAnswer}
                  result={answerInputResult}
                  onSubmit={submitAnswer}
                />
              </ScoreHintCard>

              <AntiSpoilerCard
                className="sm:order-first"
                key={round ? `${round.id}-${round.revision}` : `reveal-${reveal?.roundId ?? "idle"}`}
                thumbnailUrl={
                  phase === "roundReveal"
                    ? (reveal?.resourceUrl ?? round?.thumbnailUrl ?? null)
                    : snapshot.config.progressiveThumbnailReveal
                      ? (round?.thumbnailUrl ?? null)
                      : null
                }
                startedAt={round ? roundStartedAt : undefined}
                deadlineAt={round ? deadlineAt : undefined}
                revealed={phase === "roundReveal"}
              />
            </div>

            {viewer.isHost && phase === "playing" ? (
              <Button
                className="w-full"
                size="lg"
                variant="outline"
                disabled={!connected || busy}
                onClick={() => void runControl(command.skip)}
              >
                <SkipForwardIcon />
                Bỏ qua vòng
              </Button>
            ) : null}

            {viewer.isHost && phase === "roundReveal" && !snapshot.config.autoNextRound ? (
              <Button
                className="w-full"
                size="lg"
                disabled={!connected || busy}
                onClick={() => void runControl(command.next)}
              >
                <SkipForwardIcon />
                Vòng tiếp theo
              </Button>
            ) : null}

            {viewer.isHost && phase === "paused" ? (
              <Button
                className="w-full"
                size="lg"
                disabled={!connected || busy}
                onClick={() => void runControl(command.continue)}
              >
                Tiếp tục
              </Button>
            ) : null}

            {chat("h-72")}
          </div>

          <aside className="min-w-0 space-y-4 lg:sticky-with-chrome lg:self-start">
            <div className="segmented grid-cols-2">
              <button
                type="button"
                className="segmented-trigger"
                data-state={sidebarTab === "leaderboard" ? "active" : undefined}
                onClick={() => setSidebarTab("leaderboard")}
              >
                <TrophyIcon className="size-4" />
                BXH Phòng
              </button>
              <button
                type="button"
                className="segmented-trigger"
                data-state={sidebarTab === "results" ? "active" : undefined}
                onClick={() => setSidebarTab("results")}
              >
                <ListChecksIcon className="size-4" />
                Lịch sử đáp án
              </button>
            </div>

            {sidebarTab === "leaderboard" ? (
              <div className="rounded-lg border bg-card p-2">
                <GuessLeaderboard participants={snapshot.participants} viewerId={viewer.id} />
              </div>
            ) : (
              <div
                className="max-h-results space-y-3 overflow-y-auto overscroll-contain pr-1"
                style={{ maxHeight: "min(16rem, 35vh)" }}
              >
                {phase === "roundReveal" && reveal ? (
                  <GuessRoundResults
                    roundNumber={reveal.roundNumber}
                    results={reveal.results.map((result) => ({ ...result, isCorrect: result.correct }))}
                    viewerId={viewer.id}
                    answerTitle={reveal.displayName}
                    answerSubtitle={reveal.songName}
                    resourceUrl={reveal.resourceUrl}
                    comboLabel="×1.45"
                  />
                ) : null}

                {pastReveals.map((entry) => (
                  <GuessRoundResults
                    key={entry.roundId}
                    roundNumber={entry.roundNumber}
                    results={entry.results.map((result) => ({ ...result, isCorrect: result.correct }))}
                    viewerId={viewer.id}
                    answerTitle={entry.displayName}
                    answerSubtitle={entry.songName}
                    resourceUrl={entry.resourceUrl}
                    comboLabel="×1.45"
                    variant="past"
                  />
                ))}

                {!(phase === "roundReveal" && reveal) && pastReveals.length === 0 ? (
                  <p className="flex items-center gap-2 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
                    <HistoryIcon className="size-4" />
                    Chưa có round nào kết thúc.
                  </p>
                ) : null}
              </div>
            )}

            <GuessEventFeed events={feedEvents} />
          </aside>
        </section>
      ) : null}

      {phase === "finished" ? (
        <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-8 pt-5 sm:px-6">
          <SongGuessResult
            snapshot={snapshot}
            canRematch={viewer.isHost && connected && !busy}
            onRematch={() => void runControl(command.rematch)}
          />
          {chat("h-96")}
        </div>
      ) : null}
    </main>
  )
}
