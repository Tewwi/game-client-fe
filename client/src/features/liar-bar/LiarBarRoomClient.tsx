"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { RotateCcwIcon, ShieldQuestionIcon, TrophyIcon } from "lucide-react"

import { RoomHeaderBar } from "@/components/room/RoomHeaderBar"
import { RoomChat } from "@/components/room/RoomChat"
import { Timer } from "@/components/room/Timer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ChatMessage } from "@/shared/types"
import { useChatSocket } from "@/features/song-guess/use-chat-socket"
import { LiarBarCard } from "./LiarBarCard"
import { useLiarBarSocket } from "./use-liar-bar-socket"
import type { LiarBarAck, Rank } from "./types"

export function LiarBarRoomClient({ code }: { code: string }) {
  const router = useRouter()
  const {
    connected,
    restoring,
    connectionError,
    sessionError,
    systemStatus,
    snapshot,
    session,
    sessionEpoch,
    clockOffsetMs,
    command,
    retryConnection,
    clearSession,
  } = useLiarBarSocket(code)
  const chatKey =
    connected &&
    session &&
    sessionEpoch > 0 &&
    snapshot?.roomId === session.roomId
      ? `${session.roomId}:${session.participantId}:${sessionEpoch}`
      : null
  const chat = useChatSocket(chatKey, command.chatTicket)
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const [selection, setSelection] = useState<{
    key: string
    indices: number[]
  }>({ key: "", indices: [] })
  const game = snapshot?.game
  const reveal = game?.reveal
  const members = snapshot?.members ?? []
  const viewerId = session?.participantId
  const viewer = members.find((member) => member.id === viewerId)
  const ownPlayer = game?.players.find((player) => player.id === viewerId)
  const currentPlayer = members.find((member) => member.id === game?.turnId)
  const lastPlayer = members.find(
    (member) => member.id === game?.lastPlay?.playerId
  )
  const winner = members.find((member) => member.id === game?.winnerId)
  const isHost = Boolean(viewerId && snapshot?.hostId === viewerId)
  const attached = connected && sessionEpoch > 0
  const myTurn = Boolean(
    attached &&
    !snapshot?.recovering &&
    game?.phase === "playing" &&
    game.turnId === viewerId &&
    ownPlayer?.alive
  )
  const hand = ownPlayer?.hand ?? []
  const selectionKey = `${game?.round}:${game?.turnId}:${hand.join(",")}`
  const selected = selection.key === selectionKey ? selection.indices : []
  const chatMessages: ChatMessage[] = chat.messages.map((message) => ({
    ...message,
    sentAt: Date.parse(message.sentAt),
  }))

  const run = async (
    action: () => Promise<LiarBarAck<{ appliedVersion: number }>>
  ) => {
    if (busy) return
    setBusy(true)
    const result = await action()
    setBusy(false)
    if (!result.ok)
      toast.error(
        result.error.code === "VERSION_CONFLICT"
          ? "Phòng đã cập nhật. Hãy chọn lại sau khi đồng bộ."
          : `Lệnh chưa thực hiện được: ${result.error.code}`
      )
    return result.ok
  }

  const join = async () => {
    if (!name.trim()) return
    setBusy(true)
    const result = await command.join(code, name)
    setBusy(false)
    if (!result.ok)
      toast.error(`Không tham gia được phòng: ${result.error.code}`)
  }

  const leave = async () => {
    if (await run(command.leave)) {
      clearSession()
      router.push("/game/liar-bar")
    }
  }

  const play = async () => {
    if (await run(() => command.play(selected)))
      setSelection({ key: selectionKey, indices: [] })
  }

  const sendChat = async (content: { text: string } | { gifUrl: string }) => {
    const result = await chat.send(content)
    return result.ok
      ? {
          ok: true as const,
          data: { ...result.data, sentAt: Date.parse(result.data.sentAt) },
        }
      : { ok: false as const, error: result.error }
  }

  if (restoring && !snapshot)
    return (
      <main className="grid min-h-svh place-items-center p-4">
        Đang khôi phục phiên Liar Bar…
      </main>
    )

  if (sessionError === "ROOM_CLOSED")
    return (
      <main className="grid min-h-svh place-items-center p-4 text-center">
        <div className="space-y-3">
          <h1 className="text-xl font-semibold">Phòng đã đóng</h1>
          <Button onClick={() => router.push("/game/liar-bar")}>
            Về Liar Bar
          </Button>
        </div>
      </main>
    )

  if (!session || !snapshot)
    return (
      <main className="grid min-h-svh place-items-center p-4">
        <div className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-6">
          <h1 className="text-xl font-semibold">Tham gia phòng {code}</h1>
          <p className="text-sm text-muted-foreground">
            Nhập tên để vào phòng. Chỉ có thể tham gia trước khi trận bắt đầu.
          </p>
          <Input
            value={name}
            maxLength={40}
            onChange={(event) => setName(event.target.value)}
            placeholder="Tên của bạn"
            onKeyDown={(event) => {
              if (event.key === "Enter") void join()
            }}
          />
          {sessionError ? (
            <p role="alert" className="text-sm text-destructive">
              Phiên cũ không còn hợp lệ: {sessionError}
            </p>
          ) : null}
          {connectionError ? (
            <Button variant="outline" onClick={retryConnection}>
              Kết nối lại
            </Button>
          ) : null}
          <Button
            className="w-full"
            disabled={!connected || busy || !name.trim()}
            onClick={() => void join()}
          >
            {busy ? "Đang tham gia…" : "Tham gia"}
          </Button>
        </div>
      </main>
    )

  return (
    <main className="min-h-svh bg-background text-foreground">
      <RoomHeaderBar
        code={snapshot.code}
        roomPath={`/liar-bar/room/${snapshot.code}`}
        connected={attached}
        onlineCount={members.filter((member) => member.online).length}
        onLeave={() => void leave()}
        leaveLabel="Rời phòng"
        leaveDescription="Rời phòng sẽ xóa quyền tham gia và phiên khôi phục của bạn."
        extraBadges={
          <span className="badge-pill">
            {snapshot.penaltyMode === "roulette" ? "ROULETTE" : "BA MẠNG"}
          </span>
        }
      />
      <div className="mx-auto grid w-full max-w-[84rem] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          {!attached ? (
            <p
              role="status"
              className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
            >
              Mất kết nối. Đang thử khôi phục phiên; lượt chơi sẽ đồng bộ lại
              khi kết nối.
            </p>
          ) : null}
          {systemStatus || snapshot.recovering ? (
            <p
              role="status"
              className="rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
            >
              {systemStatus === "database-unavailable"
                ? "Dịch vụ dữ liệu tạm gián đoạn."
                : "Phòng đang khôi phục. Vui lòng chờ người chơi kết nối lại."}
            </p>
          ) : null}

          {snapshot.phase === "lobby" ? (
            <section className="space-y-4 rounded-xl border bg-card p-5">
              <div>
                <h1 className="text-2xl font-semibold">Phòng Liar Bar</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Mời 2–4 người, tất cả sẵn sàng rồi host bắt đầu.
                </p>
              </div>
              <ol className="grid gap-2 sm:grid-cols-2">
                {members.map((member) => (
                  <li
                    key={member.id}
                    className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm"
                  >
                    <span>
                      {member.name}
                      {member.id === snapshot.hostId ? " · Host" : ""}
                      {member.id === viewerId ? " · Bạn" : ""}
                    </span>
                    <span
                      className={
                        member.ready ? "text-primary" : "text-muted-foreground"
                      }
                    >
                      {member.ready
                        ? "Sẵn sàng"
                        : member.online
                          ? "Đang chờ"
                          : "Offline"}
                    </span>
                  </li>
                ))}
              </ol>
              {isHost ? (
                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="room-mode" className="text-sm">
                    Chế độ:
                  </label>
                  <select
                    id="room-mode"
                    value={snapshot.penaltyMode}
                    disabled={!attached || busy || snapshot.recovering}
                    onChange={(event) =>
                      void run(() =>
                        command.configure(
                          event.target.value as "roulette" | "three-lives"
                        )
                      )
                    }
                    className="rounded-md border bg-background px-3 py-2 text-sm"
                  >
                    <option value="roulette">Roulette</option>
                    <option value="three-lives">Ba mạng</option>
                  </select>
                  <span className="text-xs text-muted-foreground">
                    Đổi chế độ sẽ đặt lại trạng thái sẵn sàng.
                  </span>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={viewer?.ready ? "outline" : "default"}
                  disabled={!attached || busy || snapshot.recovering}
                  onClick={() => void run(() => command.ready(!viewer?.ready))}
                >
                  {viewer?.ready ? "Hủy sẵn sàng" : "Sẵn sàng"}
                </Button>
                {isHost ? (
                  <Button
                    disabled={
                      !attached ||
                      busy ||
                      snapshot.recovering ||
                      members.length < 2 ||
                      members.some((member) => !member.ready)
                    }
                    onClick={() => void run(command.start)}
                  >
                    Bắt đầu
                  </Button>
                ) : null}
              </div>
            </section>
          ) : null}

          {game ? (
            <>
              <section className="space-y-4 rounded-xl border bg-card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">
                      VÒNG {game.round} · MỤC TIÊU
                    </p>
                    <h1 className="text-3xl font-bold">{game.target}</h1>
                  </div>
                  {game.phase !== "finished" && !snapshot.recovering ? (
                    <span className="rounded-md border bg-elevated px-3 py-2 font-mono text-lg">
                      <Timer deadlineAt={game.deadline + clockOffsetMs} />
                    </span>
                  ) : null}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {game.players.map((player) => {
                    const member = members.find((item) => item.id === player.id)
                    return (
                      <div
                        key={player.id}
                        className={`rounded-lg border p-3 text-sm ${player.id === game.turnId && game.phase === "playing" ? "border-primary bg-primary/5" : "bg-background"}`}
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-semibold">
                            {member?.name ?? "Người chơi"}
                            {player.id === viewerId ? " · Bạn" : ""}
                          </span>
                          <span>
                            {player.alive
                              ? `${player.cardCount} lá`
                              : "Đã bị loại"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {game.mode === "three-lives"
                            ? `${player.lives} mạng`
                            : `${player.chamber}/6 lượt roulette`}
                        </p>
                      </div>
                    )
                  })}
                </div>
                {game.phase === "playing" ? (
                  <p className="text-sm">
                    {myTurn
                      ? "Đến lượt bạn: đánh bài hoặc thách đấu lượt trước."
                      : `Đang chờ ${currentPlayer?.name ?? "người chơi"}…`}
                    {game.lastPlay
                      ? ` ${lastPlayer?.name ?? "Người trước"} vừa đánh ${game.lastPlay.cardCount} lá.`
                      : ""}
                  </p>
                ) : null}
                {game.phase === "revealing" && reveal ? (
                  <div
                    role="status"
                    className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm"
                  >
                    <div className="flex items-center gap-2 font-semibold">
                      <ShieldQuestionIcon className="size-5" /> Kết quả thách
                      đấu
                    </div>
                    <p className="mt-2">
                      {members.find((item) => item.id === reveal.play.playerId)
                        ?.name ?? "Người trước"}{" "}
                      đã đánh: {reveal.play.cards.join(", ")}.{" "}
                      {members.find((item) => item.id === reveal.loserId)
                        ?.name ?? "Một người chơi"}{" "}
                      chịu phạt{reveal.eliminated ? " và bị loại" : ""}.
                    </p>
                  </div>
                ) : null}
                {game.phase === "finished" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/40 bg-warning/10 p-4">
                    <div className="flex items-center gap-2">
                      <TrophyIcon className="size-5" />
                      <span className="font-semibold">
                        {winner
                          ? `${winner.name} thắng trận!`
                          : "Trận đấu kết thúc"}
                      </span>
                    </div>
                    {isHost ? (
                      <Button
                        disabled={!connected || busy || snapshot.recovering}
                        onClick={() => void run(command.rematch)}
                      >
                        <RotateCcwIcon /> Chơi lại
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </section>

              {game.phase === "playing" && ownPlayer?.alive ? (
                <section className="space-y-4 rounded-xl border bg-card p-5">
                  <div>
                    <h2 className="text-lg font-semibold">Bài của bạn</h2>
                    <p className="text-sm text-muted-foreground">
                      Chọn 1–3 lá để đánh úp. Người khác không thấy mặt bài cho
                      đến khi thách đấu.
                    </p>
                  </div>
                  <div className="flex gap-2 overflow-x-auto px-1 pt-3 pb-2">
                    {hand.map((rank: Rank, index) => (
                      <LiarBarCard
                        key={`${game.round}-${index}`}
                        rank={rank}
                        selected={selected.includes(index)}
                        disabled={!myTurn || busy}
                        onClick={() =>
                          setSelection({
                            key: selectionKey,
                            indices: selected.includes(index)
                              ? selected.filter((value) => value !== index)
                              : selected.length < 3
                                ? [...selected, index]
                                : selected,
                          })
                        }
                      />
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={!myTurn || busy || selected.length < 1}
                      onClick={() => void play()}
                    >
                      Đánh {selected.length || ""} lá
                    </Button>
                    <Button
                      variant="outline"
                      disabled={!myTurn || busy || !game.lastPlay}
                      onClick={() => void run(command.challenge)}
                    >
                      Thách đấu
                    </Button>
                  </div>
                </section>
              ) : null}
            </>
          ) : null}
        </div>

        <aside className="min-w-0 space-y-3">
          <h2 className="text-lg font-semibold">Chat phòng</h2>
          <div className="h-96 lg:sticky lg:top-28">
            <RoomChat
              messages={chatMessages}
              viewerId={viewerId ?? ""}
              connected={chat.status === "connected"}
              disabled={chat.status !== "connected"}
              status={chat.status}
              error={chat.error}
              onSend={async (text) => sendChat({ text })}
              onSendGif={async (gifUrl) => sendChat({ gifUrl })}
              onRetry={chat.retry}
              onHistory={() => void chat.history()}
            />
          </div>
        </aside>
      </div>
    </main>
  )
}
