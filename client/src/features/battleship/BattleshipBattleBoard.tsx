"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { CrosshairIcon, ShieldIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BattleshipGrid } from "./BattleshipGrid"
import {
  COLUMN_LABELS,
  getGridStatusMap,
  getBoardShipSprites,
  toCell,
  toCoords,
} from "./fleet-utils"
import type { BoardSize, PlayerBoard, RoomMember, ShotRecord } from "./types"
import styles from "./battleship.module.css"

interface BattleshipBattleBoardProps {
  boardSize: BoardSize
  shipCount: number
  mySeat: 0 | 1 | null
  turnSeat: 0 | 1 | null
  boards: [PlayerBoard, PlayerBoard]
  shots: ShotRecord[]
  members: RoomMember[]
  isSpectator: boolean
  revealShipsToSpectators?: boolean
  onFire: (x: number, y: number) => Promise<boolean>
  busy: boolean
  isFinished?: boolean
  winnerId?: string | null
  isPaused?: boolean
}

export function BattleshipBattleBoard({
  boardSize,
  shipCount,
  mySeat,
  turnSeat,
  boards,
  shots,
  members,
  isSpectator,
  revealShipsToSpectators = false,
  onFire,
  busy,
  isFinished = false,
  winnerId = null,
  isPaused = false,
}: BattleshipBattleBoardProps) {
  const [selection, setSelection] = useState<{
    cell: number
    shotCount: number
  } | null>(null)
  const firingRef = useRef(false)
  const seenShotCount = useRef(shots.length)
  const [explosions, setExplosions] = useState<
    { id: number; cell: number; seat: 0 | 1 }[]
  >([])
  const friendlySeat = mySeat ?? 0
  const enemySeat = friendlySeat === 0 ? 1 : 0
  const showBothFleets =
    isFinished || (mySeat === null && revealShipsToSpectators)
  const showFriendlyFleet = !isSpectator || showBothFleets
  const turnTab =
    turnSeat === null
      ? "enemy"
      : isSpectator
        ? turnSeat === friendlySeat
          ? "friendly"
          : "enemy"
        : turnSeat === mySeat
          ? "enemy"
          : "friendly"
  const [selectedTab, setSelectedTab] = useState({
    turnSeat,
    mySeat,
    isSpectator,
    tab: turnTab,
  })
  const turnChanged =
    selectedTab.turnSeat !== turnSeat ||
    selectedTab.mySeat !== mySeat ||
    selectedTab.isSpectator !== isSpectator
  if (turnChanged) {
    setSelectedTab({ turnSeat, mySeat, isSpectator, tab: turnTab })
  }
  const mobileTab = turnChanged ? turnTab : selectedTab.tab
  const friendlyPlayer = members.find((member) => member.seat === friendlySeat)
  const enemyPlayer = members.find((member) => member.seat === enemySeat)
  const winnerSeat = isFinished
    ? members.find((member) => member.id === winnerId)?.seat
    : null
  const friendlyShots = shots.filter((shot) => shot.by === enemyPlayer?.id)
  const enemyShots = shots.filter((shot) => shot.by === friendlyPlayer?.id)
  const friendlyMap = getGridStatusMap({
    ships: boards[friendlySeat].ships,
    shots: friendlyShots,
    isEnemyGrid: !showFriendlyFleet,
  })
  const enemyMap = getGridStatusMap({
    ships: boards[enemySeat].ships,
    shots: enemyShots,
    isEnemyGrid: !showBothFleets,
  })
  const isMyTurn =
    !isSpectator &&
    mySeat !== null &&
    turnSeat === mySeat &&
    !isFinished &&
    !isPaused
  const canFire = isMyTurn && !busy
  const target =
    selection &&
    selection.shotCount === shots.length &&
    !enemyShots.some((shot) => shot.cell === selection.cell)
      ? selection.cell
      : null
  const targetCoords = target === null ? null : toCoords(target, boardSize)
  const targetLabel = targetCoords
    ? `${COLUMN_LABELS[targetCoords.x]}${targetCoords.y + 1}`
    : null
  const fire = async () => {
    if (!canFire || !targetCoords || firingRef.current) return
    firingRef.current = true
    try {
      if (await onFire(targetCoords.x, targetCoords.y)) setSelection(null)
    } finally {
      firingRef.current = false
    }
  }

  const removeExplosion = useCallback((id: number) => {
    setExplosions((current) => current.filter((explosion) => explosion.id !== id))
  }, [])

  useEffect(() => {
    const previousCount = seenShotCount.current
    seenShotCount.current = shots.length
    if (shots.length < previousCount) {
      setExplosions([])
      return
    }

    const newHits = shots.slice(previousCount).flatMap((shot, index) => {
      if (!shot.hit) return []
      const shooter = members.find((member) => member.id === shot.by)
      if (shooter?.seat === null || shooter?.seat === undefined) return []
      return [{
        id: previousCount + index,
        cell: shot.cell,
        seat: (shooter.seat === 0 ? 1 : 0) as 0 | 1,
      }]
    })
    if (newHits.length === 0) return

    setExplosions((current) => [...current, ...newHits])
    const lastHit = newHits.at(-1)!
    setSelectedTab({
      turnSeat,
      mySeat,
      isSpectator,
      tab: lastHit.seat === friendlySeat ? "friendly" : "enemy",
    })
  }, [shots, members, turnSeat, mySeat, isSpectator, friendlySeat])

  return (
    <section className={styles.tacticalWrapper} aria-label="Trận hải chiến">
      <div
        className={styles.mobileTabs}
        role="group"
        aria-label="Chọn bàn hiển thị"
      >
        <Button
          variant={mobileTab === "enemy" ? "default" : "ghost"}
          className={isMyTurn ? styles.myTurnTab : undefined}
          aria-pressed={mobileTab === "enemy"}
          onClick={() =>
            setSelectedTab({ turnSeat, mySeat, isSpectator, tab: "enemy" })
          }
        >
          {isSpectator ? (enemyPlayer?.name ?? "Hạm đội 2") : "Biển đối thủ"}
          {isMyTurn && <span className={styles.turnDot} aria-hidden="true" />}
        </Button>
        <Button
          variant={mobileTab === "friendly" ? "default" : "ghost"}
          aria-pressed={mobileTab === "friendly"}
          onClick={() =>
            setSelectedTab({ turnSeat, mySeat, isSpectator, tab: "friendly" })
          }
        >
          {isSpectator ? (friendlyPlayer?.name ?? "Hạm đội 1") : "Biển của bạn"}
        </Button>
      </div>
      <div className={styles.battleGridsContainer}>
        <div
          className={`${styles.radarCard} ${isMyTurn ? styles.activeTargetBoard : ""} ${mobileTab !== "enemy" ? styles.mobileHidden : ""}`}
        >
          <div className={styles.cardHeader}>
            <div>
              <h3>{isSpectator ? "Vùng biển hạm đội 2" : "Biển đối thủ"}</h3>
              <span>{enemyPlayer?.name ?? "Đối thủ"}</span>
            </div>
            {isMyTurn ? (
              <span className={styles.turnBadge}>Lượt của bạn</span>
            ) : (
              <CrosshairIcon className="size-5" />
            )}
          </div>
          <BattleshipGrid
            boardSize={boardSize}
            label={`Vùng biển ${enemyPlayer?.name ?? "đối thủ"}`}
            cells={enemyMap}
            isLoser={winnerSeat != null && winnerSeat !== enemySeat}
            explosions={explosions.filter((explosion) => explosion.seat === enemySeat)}
            onExplosionComplete={removeExplosion}
            ships={getBoardShipSprites(
              boards[enemySeat].ships,
              showBothFleets,
              boardSize
            )}
            selectedCells={canFire && target !== null ? [target] : []}
            disabled={!canFire}
            onSelect={
              isSpectator
                ? undefined
                : (x, y) => {
                    if (canFire)
                      setSelection({
                        cell: toCell(x, y, boardSize),
                        shotCount: shots.length,
                      })
                  }
            }
          />
          {!isSpectator && !isFinished && (
            <div className={styles.fireControl}>
              <span>
                {canFire && targetLabel
                  ? `Mục tiêu ${targetLabel}`
                  : isMyTurn
                    ? "Chọn tọa độ để bắn"
                    : "Chờ đến lượt bạn"}
              </span>
              <Button
                disabled={!canFire || target === null}
                className={styles.primaryButton}
                onClick={() => void fire()}
              >
                <CrosshairIcon className="size-4" />
                {busy
                  ? "Đang gửi…"
                  : `Khai hỏa${canFire && targetLabel ? ` ${targetLabel}` : ""}`}
              </Button>
            </div>
          )}
          <p className={styles.hint}>
            {enemyShots.length} phát bắn ·{" "}
            {enemyShots.filter((shot) => shot.hit).length} phát trúng ·{" "}
            {enemyShots.filter((shot) => shot.sunk).length} tàu chìm
          </p>
        </div>
        <div
          className={`${styles.radarCard} ${mobileTab !== "friendly" ? styles.mobileHidden : ""}`}
        >
          <div className={styles.cardHeader}>
            <div>
              <h3>{isSpectator ? "Vùng biển hạm đội 1" : "Biển của bạn"}</h3>
              <span>{friendlyPlayer?.name ?? "Bạn"}</span>
            </div>
            <ShieldIcon className="size-5" />
          </div>
          <BattleshipGrid
            boardSize={boardSize}
            label={`Vùng biển ${friendlyPlayer?.name ?? "của bạn"}`}
            cells={friendlyMap}
            isLoser={winnerSeat != null && winnerSeat !== friendlySeat}
            explosions={explosions.filter((explosion) => explosion.seat === friendlySeat)}
            onExplosionComplete={removeExplosion}
            ships={getBoardShipSprites(
              boards[friendlySeat].ships,
              showFriendlyFleet,
              boardSize
            )}
          />
          <p className={styles.hint}>
            {friendlyShots.filter((shot) => shot.sunk).length}/{shipCount} tàu
            đã bị đánh chìm
            {!isSpectator && " · Đối thủ không thấy vị trí tàu chưa lộ."}
          </p>
        </div>
      </div>
      <div className={styles.legend}>
        <span>
          <i className={styles.legendShip} />
          Tàu
        </span>
        <span>
          <b>×</b> Bắn trúng
        </span>
        <span>
          <b>•</b> Bắn trượt
        </span>
        <span>
          <i className={styles.legendSunk} />
          Đã chìm
        </span>
      </div>
      <section className={styles.combatFeed} aria-label="Nhật ký phát bắn">
        <div className={styles.cardHeader}>
          <h3>Nhật ký phát bắn</h3>
          <span>{shots.length} lượt bắn</span>
        </div>
        {shots.length === 0 ? (
          <p className={styles.hint}>
            Chưa có phát bắn nào. Mỗi lượt, người chơi chọn một tọa độ.
          </p>
        ) : (
          <ol className={styles.shotList}>
            {shots
              .slice(-6)
              .reverse()
              .map((shot, index) => {
                const coordinates = toCoords(shot.cell, boardSize)
                return (
                  <li key={`${shot.by}-${shot.cell}-${shot.at}`}>
                    <span className={styles.shotNumber}>
                      {shots.length - index}
                    </span>
                    <span className={styles.shooter}>
                      {members.find((member) => member.id === shot.by)?.name ??
                        "Người chơi"}
                      {shot.automatic && <small> (tự động)</small>}
                    </span>
                    <strong>
                      {COLUMN_LABELS[coordinates.x]}
                      {coordinates.y + 1}
                    </strong>
                    <span
                      className={shot.hit ? styles.shotHit : styles.shotMiss}
                    >
                      {shot.sunk
                        ? "Chìm tàu"
                        : shot.hit
                          ? "Bắn trúng"
                          : "Bắn trượt"}
                    </span>
                  </li>
                )
              })}
          </ol>
        )}
      </section>
    </section>
  )
}
