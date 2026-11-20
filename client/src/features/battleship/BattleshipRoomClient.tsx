"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AnchorIcon } from "lucide-react"
import { toast } from "sonner"
import { RoomChat } from "@/components/room/RoomChat"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { ChatMessage } from "@/shared/types"
import { useChatSocket } from "@/features/song-guess/use-chat-socket"
import { useBattleshipSocket } from "./use-battleship-socket"
import { BattleshipRoomHeader } from "./BattleshipRoomHeader"
import { BattleshipPlacementBoard } from "./BattleshipPlacementBoard"
import { BattleshipBattleBoard } from "./BattleshipBattleBoard"
import { BattleshipLobbyView } from "./BattleshipLobbyView"
import { BattleshipResultPanel } from "./BattleshipResultPanel"
import type { BattleshipAck, MemberRole, ShipPlacement } from "./types"
import styles from "./battleship.module.css"

export function BattleshipRoomClient({ code }: { code: string }) {
  const router = useRouter()
  const {
    connected,
    restoring,
    connectionError,
    sessionError,
    roomClosed,
    snapshot,
    session,
    sessionEpoch,
    clockOffsetMs,
    command,
    retryConnection,
  } = useBattleshipSocket(code)
  const [joinName, setJoinName] = useState("")
  const [joinRole, setJoinRole] = useState<MemberRole>("contestant")
  const [busy, setBusy] = useState(false)
  const actionRef = useRef(false)
  const chatKey =
    connected &&
    !sessionError &&
    session &&
    sessionEpoch > 0 &&
    snapshot?.code === session.code
      ? `${session.code}:${session.participantId}:${sessionEpoch}`
      : null
  const chat = useChatSocket(chatKey, command.chatTicket)
  const messages: ChatMessage[] = chat.messages.map((message) => ({
    ...message,
    sentAt: Date.parse(message.sentAt),
  }))
  const myId = session?.participantId
  const myMember = snapshot?.members.find((member) => member.id === myId)
  const mySeat = snapshot?.seat ?? myMember?.seat ?? null
  const isSpectator = myMember?.role === "spectator" || mySeat === null
  const disabled = busy || !connected || restoring || Boolean(sessionError)
  const deadline =
    snapshot?.phase === "playing" && snapshot.turnDeadline
      ? Date.parse(snapshot.turnDeadline) + clockOffsetMs
      : null
  const classicFleetSetup =
    snapshot?.mode === "classic" &&
    snapshot.phase === "lobby" &&
    snapshot.members.filter((member) => member.seat !== null).length === 2
  const phaseLabel =
    snapshot?.phase === "lobby"
      ? classicFleetSetup
        ? "Xếp hạm đội"
        : "Chờ người chơi"
      : snapshot?.phase === "preparing"
        ? "Xếp hạm đội"
        : snapshot?.phase === "paused"
          ? "Tạm dừng"
          : snapshot?.phase === "finished"
            ? "Kết quả trận đấu"
            : "Đang giao chiến"

  const runAction = async <T,>(action: () => Promise<BattleshipAck<T>>) => {
    if (actionRef.current || !connected || restoring) return false
    actionRef.current = true
    setBusy(true)
    try {
      const result = await action()
      if (!result.ok) {
        toast.error(result.error.message || result.error.code)
        return false
      }
      return true
    } catch {
      toast.error(
        "Không thực hiện được thao tác. Kiểm tra kết nối rồi thử lại."
      )
      return false
    } finally {
      actionRef.current = false
      setBusy(false)
    }
  }
  const leave = async () => {
    if (await runAction(command.leave)) router.push("/game/battleship")
  }
  const close = async () => {
    if (await runAction(command.close)) router.push("/game/battleship")
  }
  const confirmFleet = async (ships: ShipPlacement[]) =>
    runAction(async () => {
      const placed = await command.placeShips(ships)
      if (!placed.ok) return placed
      return command.setReady()
    })
  const join = async () => {
    if (!joinName.trim()) return
    await runAction(() => command.join(code, joinName.trim(), joinRole))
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

  useEffect(() => {
    if (roomClosed) {
      toast.info("Phòng Hải chiến đã đóng.")
      router.replace("/game/battleship")
    }
  }, [roomClosed, router])

  if (restoring)
    return (
      <main className={styles.page}>
        <div className={styles.centerState}>
          <AnchorIcon className="size-10" />
          <h1>Đang khôi phục phòng {code}</h1>
          <p>Đang lấy lại vị trí và trạng thái hạm đội của bạn…</p>
        </div>
      </main>
    )

  if (!snapshot || !session)
    return (
      <main className={styles.page}>
        <form
          className={styles.joinPanel}
          onSubmit={(event) => {
            event.preventDefault()
            void join()
          }}
        >
          <AnchorIcon className="size-8" />
          <h1>Tham gia phòng {code}</h1>
          <p>Nhập tên để chơi hoặc theo dõi trận Hải chiến.</p>
          <Label htmlFor="join-name">Tên thuyền trưởng</Label>
          <Input
            id="join-name"
            value={joinName}
            onChange={(event) => setJoinName(event.target.value)}
            maxLength={20}
            autoComplete="nickname"
            placeholder="Tên của bạn"
          />
          <fieldset>
            <legend>Vai trò</legend>
            <div className={styles.segmented}>
              <button
                type="button"
                aria-pressed={joinRole === "contestant"}
                onClick={() => setJoinRole("contestant")}
              >
                Người chơi
              </button>
              <button
                type="button"
                aria-pressed={joinRole === "spectator"}
                onClick={() => setJoinRole("spectator")}
              >
                Khán giả
              </button>
            </div>
          </fieldset>
          {(connectionError || sessionError) && (
            <p role="alert">
              {connectionError
                ? "Chưa kết nối được máy chủ."
                : "Chưa khôi phục được phiên trước. Thử kết nối lại hoặc tham gia bằng tên mới."}
              <Button type="button" variant="ghost" onClick={retryConnection}>
                Thử kết nối lại
              </Button>
            </p>
          )}
          <Button
            type="submit"
            className={styles.primaryButton}
            disabled={busy || !connected || !joinName.trim()}
          >
            {busy
              ? "Đang tham gia…"
              : !connected
                ? "Đang kết nối…"
                : "Vào phòng"}
          </Button>
          <Link href="/game/battleship" className={styles.backLink}>
            Quay lại sảnh Hải chiến
          </Link>
        </form>
      </main>
    )

  return (
    <main className={styles.page}>
      <BattleshipRoomHeader
        code={snapshot.code}
        connected={connected && !sessionError}
        onlineCount={snapshot.members.filter((member) => member.online).length}
        isHost={snapshot.hostId === myId}
        deadlineAt={deadline}
        busy={disabled}
        onLeave={() => void leave()}
        onClose={() => void close()}
      />
      <div className={styles.roomShell}>
        {(!connected || sessionError) && (
          <div className={styles.reconnectBanner} role="alert">
            <span>
              {sessionError
                ? "Chưa khôi phục được phiên chơi. Thử kết nối lại để đồng bộ bàn chơi."
                : "Mất kết nối máy chủ. Các thao tác đang tạm khóa để giữ đúng trạng thái trận."}
            </span>
            <Button variant="outline" size="sm" onClick={retryConnection}>
              Kết nối lại
            </Button>
          </div>
        )}
        <div className={styles.roomHeading}>
          <div>
            <h1>{phaseLabel}</h1>
            <p>
              {snapshot.mode === "classic" ? "Đấu 1 với 1" : "Giải đấu"}
              {` · ${snapshot.shipCount ?? 5} tàu mỗi người`}
              {` · ${snapshot.boardSize ?? 10} × ${snapshot.boardSize ?? 10} ô`}
              {snapshot.turnTimeSeconds
                ? ` · ${snapshot.turnTimeSeconds} giây mỗi lượt`
                : " · Không giới hạn thời gian"}
            </p>
          </div>
          <span className={styles.pill}>
            {isSpectator
              ? "Đang theo dõi"
              : `Thuyền trưởng ${myMember?.name ?? ""}`}
          </span>
        </div>
        <div className={styles.roomLayout}>
          <div className={styles.playArea}>
            {snapshot.phase === "finished" && (
              <BattleshipResultPanel
                winnerId={snapshot.winner}
                finishReason={snapshot.finishReason}
                rematchVotes={snapshot.rematchVotes}
                myId={myId}
                members={snapshot.members}
                mode={snapshot.mode}
                busy={disabled}
                onRematch={() => runAction(command.rematch)}
                onLeave={() => void leave()}
              />
            )}
            {snapshot.phase === "lobby" && !classicFleetSetup && (
              <BattleshipLobbyView
                code={snapshot.code}
                isHost={snapshot.hostId === myId}
                myId={myId}
                members={snapshot.members}
                mode={snapshot.mode}
                tournament={snapshot.tournament}
                onStartTournament={() => runAction(command.startTournament)}
                busy={disabled}
              />
            )}
            {(snapshot.phase === "preparing" || classicFleetSetup) &&
              (isSpectator ? (
                <section className={styles.lobby}>
                  <AnchorIcon className="size-8" />
                  <h2>Hai hạm đội đang xếp tàu</h2>
                  <p>
                    Bạn đang theo dõi. Bàn đấu sẽ xuất hiện khi cả hai thuyền
                    trưởng sẵn sàng.
                  </p>
                  {snapshot.members
                    .filter((member) => member.seat !== null)
                    .map((member) => (
                      <p key={member.id}>
                        <strong>{member.name}</strong>:{" "}
                        {member.ready ? "Đã sẵn sàng" : "Đang xếp tàu"}
                      </p>
                    ))}
                </section>
              ) : (
                <BattleshipPlacementBoard
                  boardSize={snapshot.boardSize ?? 10}
                  shipCount={snapshot.shipCount ?? 5}
                  initialShips={snapshot.boards[mySeat!].ships}
                  onConfirmFleet={confirmFleet}
                  isReady={Boolean(myMember?.ready)}
                  busy={disabled}
                />
              ))}
            {(["playing", "paused", "finished"] as string[]).includes(
              snapshot.phase
            ) && (
              <BattleshipBattleBoard
                boardSize={snapshot.boardSize ?? 10}
                shipCount={snapshot.shipCount ?? 5}
                mySeat={mySeat}
                turnSeat={snapshot.turn}
                boards={snapshot.boards}
                revealShipsToSpectators={snapshot.revealShipsToSpectators}
                shots={snapshot.shots}
                members={snapshot.members}
                isSpectator={isSpectator}
                onFire={(x, y) => runAction(() => command.fire(x, y))}
                busy={disabled}
                isFinished={snapshot.phase === "finished"}
                winnerId={snapshot.winner}
                isPaused={snapshot.phase === "paused"}
              />
            )}
          </div>
          <aside className={styles.roomSidebar}>
            <section className={styles.crewPanel}>
              <h2>Trong phòng</h2>
              {snapshot.members.map((member) => (
                <div key={member.id} className={styles.crewMember}>
                  <span
                    className={
                      member.online ? styles.onlineDot : styles.offlineDot
                    }
                  />
                  <span className={styles.crewName}>
                    {member.name}
                    {member.id === myId ? " (bạn)" : ""}
                    <small>
                      {member.role === "spectator"
                        ? "Khán giả"
                        : member.seat === null
                          ? "Chờ lượt thi đấu"
                          : snapshot.phase === "preparing"
                            ? member.ready
                              ? "Đã sẵn sàng"
                              : "Đang xếp tàu"
                            : "Người chơi"}
                    </small>
                  </span>
                  {member.id === snapshot.hostId && (
                    <span className={styles.hostLabel}>Chủ phòng</span>
                  )}
                </div>
              ))}
            </section>
            <div className={styles.chatPanel}>
              <RoomChat
                messages={messages}
                viewerId={myId ?? ""}
                connected={chat.status === "connected"}
                disabled={chat.status !== "connected"}
                status={chat.status}
                error={chat.error}
                onSend={(text) => sendChat({ text })}
                onSendGif={(gifUrl) => sendChat({ gifUrl })}
                onRetry={chat.retry}
                onHistory={() => void chat.history()}
              />
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
