"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { WavesIcon } from "lucide-react"
import { toast } from "sonner"
import { RoomChat } from "@/components/room/RoomChat"
import { RoomHeaderBar } from "@/components/room/RoomHeaderBar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ChatMessage } from "@/shared/types"
import { useChatSocket } from "@/features/song-guess/use-chat-socket"
import { useBattleshipSocket } from "./use-battleship-socket"
import { BattleshipPlacementBoard } from "./BattleshipPlacementBoard"
import { BattleshipBattleBoard } from "./BattleshipBattleBoard"
import { BattleshipLobbyView } from "./BattleshipLobbyView"
import { BattleshipGameOverModal } from "./BattleshipGameOverModal"
import type { BattleshipAck, ShipPlacement } from "./types"

export function BattleshipRoomClient({ code }: { code: string }) {
  const router = useRouter()
  const {
    connected,
    restoring,
    roomClosed,
    snapshot,
    session,
    sessionEpoch,
    clockOffsetMs,
    command,
  } = useBattleshipSocket(code)

  const [joinName, setJoinName] = useState("")
  const [busy, setBusy] = useState(false)
  const [hasPlaced, setHasPlaced] = useState(false)

  // Chat integration
  const chatKey =
    connected &&
    session &&
    sessionEpoch > 0 &&
    snapshot?.code === session.code
      ? `${session.code}:${session.participantId}:${sessionEpoch}`
      : null

  const chat = useChatSocket(chatKey, command.chatTicket)

  const chatMessages: ChatMessage[] = chat.messages.map((m) => ({
    ...m,
    sentAt: Date.parse(m.sentAt),
  }))

  const sendChat = async (content: { text: string } | { gifUrl: string }) => {
    const result = await chat.send(content)
    return result.ok
      ? {
          ok: true as const,
          data: { ...result.data, sentAt: Date.parse(result.data.sentAt) },
        }
      : { ok: false as const, error: result.error }
  }

  const myId = session?.participantId
  const myMember = snapshot?.members.find((m) => m.id === myId)
  const mySeat = snapshot?.seat ?? myMember?.seat ?? null
  const isHost = Boolean(myId && snapshot?.hostId === myId)
  const isSpectator = myMember?.role === "spectator" || mySeat === null

  const onlineCount =
    snapshot?.members.filter((m) => m.online).length ?? 0

  const deadlineAtMs = snapshot?.turnDeadline
    ? Date.parse(snapshot.turnDeadline) + clockOffsetMs
    : null

  useEffect(() => {
    if (roomClosed) {
      toast.error("Phòng chơi đã bị đóng")
      router.push("/game/battleship")
    }
  }, [roomClosed, router])

  const runAction = async <T,>(action: () => Promise<BattleshipAck<T>>) => {
    if (busy) return false
    setBusy(true)
    try {
      const res = await action()
      if (!res.ok) {
        toast.error(`Thao tác không thành công: ${res.error.message || res.error.code}`)
        return false
      }
      return true
    } finally {
      setBusy(false)
    }
  }

  const handleJoin = async () => {
    if (!joinName.trim()) {
      toast.error("Vui lòng nhập tên")
      return
    }
    await runAction(() => command.join(code, joinName))
  }

  const handleLeave = async () => {
    await runAction(() => command.leave())
    router.push("/game/battleship")
  }

  const handleClose = async () => {
    await runAction(() => command.close())
    router.push("/game/battleship")
  }

  const handleSaveFleet = async (ships: ShipPlacement[]) => {
    const ok = await runAction(() => command.placeShips(ships))
    if (ok) setHasPlaced(true)
    return ok
  }

  const handleSetReady = async () => {
    return runAction(() => command.setReady())
  }

  const handleFire = async (x: number, y: number) => {
    return runAction(() => command.fire(x, y))
  }

  const handleRematch = async () => {
    return runAction(() => command.rematch())
  }

  const handleStartTournament = async () => {
    return runAction(() => command.startTournament())
  }

  // If restoring previous session
  if (restoring) {
    return (
      <main className="min-h-svh flex flex-col items-center justify-center bg-background text-foreground p-4">
        <div className="flex flex-col items-center gap-3">
          <WavesIcon className="size-10 text-cyan-400 animate-bounce" />
          <p className="text-sm font-medium text-muted-foreground">
            Đang khôi phục hạm đội #{code}...
          </p>
        </div>
      </main>
    )
  }

  // Not in room and needs to join
  if (!snapshot || !session) {
    return (
      <main className="min-h-svh flex flex-col items-center justify-center bg-background text-foreground p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl flex flex-col gap-4">
          <div className="text-center">
            <h1 className="text-xl font-bold text-foreground">Tham gia phòng #{code}</h1>
            <p className="text-xs text-muted-foreground mt-1">
              Nhập tên thủy thủ để vào bàn hải chiến
            </p>
          </div>

          <div className="space-y-2">
            <Input
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Tên của bạn..."
              maxLength={24}
              onKeyDown={(e) => e.key === "Enter" && void handleJoin()}
            />
          </div>

          <Button
            onClick={() => void handleJoin()}
            disabled={busy || !joinName.trim()}
            className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-bold"
          >
            Vào phòng
          </Button>

          <Button
            variant="ghost"
            onClick={() => router.push("/game/battleship")}
            className="text-xs text-muted-foreground"
          >
            Quay lại sảnh
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-svh flex flex-col bg-background text-foreground">
      {/* Room Header Bar */}
      <RoomHeaderBar
        code={snapshot.code}
        connected={connected}
        onlineCount={onlineCount}
        isHost={isHost}
        deadlineAt={deadlineAtMs}
        onLeave={() => void handleLeave()}
        onCloseMatch={isHost ? () => void handleClose() : undefined}
        roomPath={`/battleship/room/${snapshot.code}`}
      />

      {/* Main Play Area */}
      <div className="mx-auto w-full max-w-[84rem] flex-1 px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Tactical Game Content */}
          <div className="lg:col-span-8 flex flex-col gap-6">
            {snapshot.phase === "lobby" && (
              <BattleshipLobbyView
                code={snapshot.code}
                isHost={isHost}
                myId={myId}
                mySeat={mySeat}
                members={snapshot.members}
                mode={snapshot.mode}
                tournament={snapshot.tournament}
                onStartTournament={handleStartTournament}
                busy={busy}
              />
            )}

            {snapshot.phase === "preparing" && (
              <BattleshipPlacementBoard
                onSaveFleet={handleSaveFleet}
                onSetReady={handleSetReady}
                isReady={Boolean(myMember?.ready)}
                hasPlaced={hasPlaced}
                busy={busy}
              />
            )}

            {(snapshot.phase === "playing" ||
              snapshot.phase === "finished" ||
              snapshot.phase === "paused") && (
              <BattleshipBattleBoard
                mySeat={mySeat}
                turnSeat={snapshot.turn}
                boards={snapshot.boards}
                boardSize={snapshot.boardSize}
                revealShipsToSpectators={snapshot.revealShipsToSpectators}
                shots={snapshot.shots}
                members={snapshot.members}
                isSpectator={isSpectator}
                onFire={handleFire}
                busy={busy}
                isFinished={snapshot.phase === "finished"}
              />
            )}
          </div>

          {/* Right: Room Chat Sidebar */}
          <div className="lg:col-span-4 flex flex-col gap-4">
            <div className="sticky top-20 h-[520px]">
              <RoomChat
                messages={chatMessages}
                viewerId={myId ?? ""}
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
          </div>
        </div>
      </div>

      {/* Finished Game Modal */}
      {snapshot.phase === "finished" && (
        <BattleshipGameOverModal
          winnerId={snapshot.winner}
          finishReason={snapshot.finishReason}
          rematchVotes={snapshot.rematchVotes}
          myId={myId}
          members={snapshot.members}
          onRematch={handleRematch}
          onLeave={() => void handleLeave()}
          busy={busy}
        />
      )}
    </main>
  )
}
