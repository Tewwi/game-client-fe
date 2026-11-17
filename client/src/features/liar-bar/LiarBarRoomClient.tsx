"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ShieldAlertIcon } from "lucide-react"

import { RoomHeaderBar } from "@/components/room/RoomHeaderBar"
import { RoomChat } from "@/components/room/RoomChat"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ChatMessage } from "@/shared/types"
import { useChatSocket } from "@/features/song-guess/use-chat-socket"
import { LiarBarTable } from "./LiarBarTable"
import { LiarBarLobbyView } from "./LiarBarLobbyView"
import { useLiarBarSocket } from "./use-liar-bar-socket"
import type { LiarBarAck } from "./types"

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
        <div className="flex flex-col items-center gap-3">
          <div className="size-10 rounded-full border-4 border-amber-500 border-t-transparent animate-spin" />
          <p className="font-medium text-muted-foreground">
            Đang khôi phục phiên Liar Bar…
          </p>
        </div>
      </main>
    )

  if (sessionError === "ROOM_CLOSED")
    return (
      <main className="grid min-h-svh place-items-center p-4 text-center">
        <div className="space-y-4 rounded-2xl border border-border/80 bg-card p-8 shadow-xl max-w-md">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlertIcon className="size-6" />
          </div>
          <h1 className="text-xl font-bold">Phòng đã đóng</h1>
          <p className="text-sm text-muted-foreground">
            Phòng chơi này đã bị đóng hoặc kết thúc.
          </p>
          <Button
            className="w-full bg-primary"
            onClick={() => router.push("/game/liar-bar")}
          >
            Về sảnh Liar Bar
          </Button>
        </div>
      </main>
    )

  if (!session || !snapshot)
    return (
      <main className="grid min-h-svh place-items-center p-4 bg-background">
        <div className="w-full max-w-md space-y-5 rounded-2xl border border-amber-950/20 bg-card p-6 sm:p-8 shadow-2xl">
          <div className="space-y-1 text-center">
            <span className="font-mono text-xs uppercase tracking-widest text-amber-500">
              Sòng bạc Liar Bar
            </span>
            <h1 className="text-2xl font-black tracking-tight">
              Tham gia phòng {code}
            </h1>
            <p className="text-xs text-muted-foreground">
              Nhập tên để vào phòng. Nếu trận đã bắt đầu hoặc đủ ghế, bạn vẫn có thể xem và chat.
            </p>
          </div>

          <div className="space-y-3">
            <Input
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
              placeholder="Tên của bạn trên bàn bài"
              autoFocus
              onKeyDown={(event) => {
                if (event.key === "Enter") void join()
              }}
              className="text-center font-medium h-11"
            />

            {sessionError && (
              <p role="alert" className="text-center text-xs text-destructive">
                Phiên cũ không còn hợp lệ: {sessionError}
              </p>
            )}

            {connectionError && (
              <Button
                variant="outline"
                className="w-full"
                onClick={retryConnection}
              >
                Kết nối lại
              </Button>
            )}

            <Button
              className="w-full h-11 font-bold bg-amber-500 hover:bg-amber-600 text-black shadow-md"
              disabled={!connected || busy || !name.trim()}
              onClick={() => void join()}
            >
              {busy ? "Đang tham gia…" : "Vào phòng"}
            </Button>
          </div>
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
          <span className="badge-pill font-mono font-bold text-amber-500">
            {snapshot.penaltyMode === "roulette" ? "Roulette" : "Ba mạng"}
          </span>
        }
      />

      <div className="mx-auto grid w-full max-w-[84rem] gap-5 px-3 py-4 sm:px-6 sm:py-5 xl:grid-cols-[minmax(0,1fr)_19rem] 2xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          {!attached && (
            <p
              role="status"
              className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning font-medium"
            >
              Mất kết nối. Đang thử khôi phục phiên; lượt chơi sẽ đồng bộ lại khi kết nối.
            </p>
          )}

          {(systemStatus || snapshot.recovering) && (
            <p
              role="status"
              className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm text-warning font-medium"
            >
              {systemStatus === "database-unavailable"
                ? "Dịch vụ dữ liệu tạm gián đoạn."
                : "Phòng đang khôi phục. Vui lòng chờ người chơi kết nối lại."}
            </p>
          )}

          {viewer?.seat === null && (
            <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-600 dark:text-amber-300">
              Bạn đang xem với vai trò khán giả. Bạn có thể theo dõi ván và trò chuyện tại bàn.
            </p>
          )}

          {/* LOBBY VIEW */}
          {snapshot.phase === "lobby" && (
            <LiarBarLobbyView
              code={snapshot.code}
              hostId={snapshot.hostId}
              viewerId={viewerId}
              members={members}
              penaltyMode={snapshot.penaltyMode}
              attached={attached}
              busy={busy}
              recovering={snapshot.recovering}
              onReady={(ready) => void run(() => command.ready(ready))}
              onStart={() => void run(command.start)}
              onConfigure={(mode) => void run(() => command.configure(mode))}
            />
          )}

          {/* PLAYING / REVEALING / FINISHED VIEW: ALL IN ONE TABLE */}
          {game && (
            <LiarBarTable
              round={game.round}
              target={game.target}
              penaltyMode={game.mode}
              phase={game.phase}
              deadline={game.deadline}
              clockOffsetMs={clockOffsetMs}
              recovering={snapshot.recovering}
              players={game.players}
              members={members}
              turnId={game.turnId}
              viewerId={viewerId}
              hostId={snapshot.hostId}
              lastPlay={game.lastPlay}
              hand={hand}
              selected={selected}
              onCardClick={(index) =>
                setSelection({
                  key: selectionKey,
                  indices: selected.includes(index)
                    ? selected.filter((value) => value !== index)
                    : selected.length < 3
                      ? [...selected, index]
                      : selected,
                })
              }
              onPlay={() => void play()}
              onChallenge={() => void run(command.challenge)}
              onRematch={() => void run(command.rematch)}
              myTurn={myTurn}
              busy={busy}
              isHost={isHost}
              reveal={reveal}
              winner={winner}
            />
          )}
        </div>

        {/* Aside: Room Chat */}
        <aside className="min-w-0 space-y-3 xl:sticky xl:top-20 xl:self-start">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Trò chuyện tại bàn</h2>
            <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {members.length} người
            </span>
          </div>

          <div className="h-[360px] xl:h-[640px]">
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
