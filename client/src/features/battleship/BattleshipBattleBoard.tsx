"use client"

import { useMemo, useState } from "react"
import { CrosshairIcon, FlameIcon, ShieldIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  GRID_SIZE,
  getGridStatusMap,
  toCell,
  toCoords,
} from "./fleet-utils"
import type { PlayerBoard, RoomMember, ShotRecord } from "./types"
import styles from "./battleship.module.css"

interface BattleshipBattleBoardProps {
  mySeat: 0 | 1 | null
  turnSeat: 0 | 1 | null
  boards: [PlayerBoard, PlayerBoard]
  boardSize?: number
  revealShipsToSpectators?: boolean
  shots: ShotRecord[]
  members: RoomMember[]
  isSpectator: boolean
  onFire: (x: number, y: number) => Promise<boolean>
  busy: boolean
  isFinished?: boolean
}

export function BattleshipBattleBoard({
  mySeat,
  turnSeat,
  boards,
  boardSize = GRID_SIZE,
  revealShipsToSpectators = false,
  shots,
  members,
  isSpectator,
  onFire,
  busy,
  isFinished = false,
}: BattleshipBattleBoardProps) {
  const [mobileTab, setMobileTab] = useState<"enemy" | "friendly">("enemy")

  const isMyTurn =
    !isFinished && !isSpectator && mySeat !== null && turnSeat === mySeat
  const showBothFleets =
    isFinished || (mySeat === null && revealShipsToSpectators)
  const columnLabels = Array.from({ length: boardSize }, (_, index) =>
    String.fromCharCode(65 + index)
  )
  const rowLabels = Array.from({ length: boardSize }, (_, index) => index + 1)
  const gridTracks = `24px repeat(${boardSize}, minmax(0, 1fr))`
  const gridStyle = {
    gridTemplateColumns: gridTracks,
    gridTemplateRows: gridTracks,
  }
  const enemySeat: 0 | 1 = mySeat === 0 ? 1 : 0

  // Boards
  const friendlyBoard = mySeat !== null ? boards[mySeat] : boards[0]
  const enemyBoard = mySeat !== null ? boards[enemySeat] : boards[1]

  const friendlyPlayer = members.find((m) => m.seat === (mySeat ?? 0))
  const enemyPlayer = members.find(
    (m) => m.seat === (mySeat !== null ? enemySeat : 1)
  )

  // Shots directed at friendly board (by enemy)
  const friendlyIncomingShots = useMemo(() => {
    if (!friendlyPlayer) return []
    return shots.filter((s) => s.by !== friendlyPlayer.id)
  }, [shots, friendlyPlayer])

  // Shots directed at enemy board (by me / seat 0)
  const enemyIncomingShots = useMemo(() => {
    if (!enemyPlayer) return []
    return shots.filter((s) => s.by !== enemyPlayer.id)
  }, [shots, enemyPlayer])

  // Map cell statuses
  const friendlyCellMap = useMemo(() => {
    return getGridStatusMap({
      ships: friendlyBoard?.ships ?? [],
      shots: friendlyIncomingShots,
      isEnemyGrid: false,
    })
  }, [friendlyBoard, friendlyIncomingShots])

  const enemyCellMap = useMemo(() => {
    return getGridStatusMap({
      ships: enemyBoard?.ships ?? [],
      shots: enemyIncomingShots,
      isEnemyGrid: !showBothFleets,
    })
  }, [enemyBoard, enemyIncomingShots, showBothFleets])

  const alreadyShotCells = useMemo(() => {
    const set = new Set<number>()
    enemyIncomingShots.forEach((s) => set.add(s.cell))
    return set
  }, [enemyIncomingShots])

  const handleCellClick = async (x: number, y: number) => {
    if (isFinished || isSpectator || !isMyTurn || busy) return
    const cell = toCell(x, y, boardSize)
    if (alreadyShotCells.has(cell)) {
      toast.error("Tọa độ này đã được bắn trước đó!")
      return
    }

    await onFire(x, y)
  }

  // Turn announcement message
  const turnMessage = useMemo(() => {
    if (isFinished) return "Trận hải chiến đã kết thúc"
    if (mySeat !== null) {
      return isMyTurn
        ? "ĐANG ĐẾN LƯỢT BẠN — CHỌN TỌA ĐỘ VÀ KHAI HỎA!"
        : "ĐỐI THỦ ĐANG NGẮM BẮN — ĐANG CHỜ PHẢN CÔNG..."
    }
    const currentMember = members.find((m) => m.seat === turnSeat)
    return `ĐANG TỚI LƯỢT: ${currentMember?.name ?? "Người chơi"}`
  }, [isFinished, mySeat, isMyTurn, turnSeat, members])

  return (
    <div className={styles.tacticalWrapper}>
      {/* Turn Banner */}
      <div
        className={`
          ${styles.turnBanner}
          ${isMyTurn ? styles.myTurnActive : styles.enemyTurnActive}
        `}
      >
        <div className="flex items-center gap-2.5">
          {isMyTurn ? (
            <CrosshairIcon className="size-5 text-cyan-400 animate-spin" />
          ) : (
            <ShieldIcon className="size-5 text-amber-400" />
          )}
          <span className="font-bold text-sm tracking-wide text-foreground">
            {turnMessage}
          </span>
        </div>
      </div>

      {/* Mobile Tab Switcher */}
      <div className="flex lg:hidden gap-2 bg-muted/40 p-1 rounded-xl">
        <Button
          size="sm"
          variant={mobileTab === "enemy" ? "default" : "ghost"}
          aria-pressed={mobileTab === "enemy"}
          onClick={() => setMobileTab("enemy")}
          className="min-w-0 flex-1 text-xs gap-1.5"
        >
          <CrosshairIcon className="size-3.5" />
          <span className="truncate">
            {isSpectator ? (enemyPlayer?.name ?? "Bên 2") : "Radar mục tiêu đối thủ"}
          </span>
        </Button>
        <Button
          size="sm"
          variant={mobileTab === "friendly" ? "default" : "ghost"}
          aria-pressed={mobileTab === "friendly"}
          onClick={() => setMobileTab("friendly")}
          className="min-w-0 flex-1 text-xs gap-1.5"
        >
          <ShieldIcon className="size-3.5" />
          <span className="truncate">
            {isSpectator
              ? (friendlyPlayer?.name ?? "Bên 1")
              : "Hạm đội phòng thủ của ta"}
          </span>
        </Button>
      </div>

      {/* Dual Tactical Grids */}
      <div className={styles.battleGridsContainer}>
        {/* ENEMY TARGET RADAR (Left or Mobile Selected) */}
        <div
          className={`${styles.radarCard} ${styles.enemyCard}`}
          data-mobile-active={mobileTab === "enemy"}
        >
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>
              <CrosshairIcon className="size-4 text-orange-400" />
              <span>
                {isSpectator
                  ? (enemyPlayer?.name ?? "Bên 2")
                  : `Radar ngắm bắn đối thủ (${enemyPlayer?.name ?? "Đối thủ"})`}
              </span>
            </div>
            {(!isSpectator || showBothFleets) && (
              <span className="shrink-0 text-xs font-mono text-orange-400">
                {isSpectator
                  ? `${enemyBoard.ships.length} TÀU CHIẾN`
                  : isMyTurn
                    ? "SẴN SÀNG KHAI HỎA"
                    : "ĐANG CHỜ"}
              </span>
            )}
          </div>

          <div className={styles.gridBoard} style={gridStyle}>
            <div className={styles.coordLabel} />
            {columnLabels.map((col) => (
              <div key={col} className={styles.coordLabel}>
                {col}
              </div>
            ))}

            {rowLabels.map((row, y) => (
              <div key={`enemy-row-${row}`} style={{ display: "contents" }}>
                <div className={styles.coordLabel}>{row}</div>
                {columnLabels.map((col, x) => {
                  const cell = toCell(x, y, boardSize)
                  const status = enemyCellMap.get(cell) || "empty"
                  const alreadyShot = alreadyShotCells.has(cell)
                  const canFire =
                    isMyTurn && !alreadyShot && !busy && !isFinished

                  let cellClass = `${styles.gridCell}`
                  if (canFire) cellClass += ` ${styles.interactiveCell}`
                  if (status === "hit") cellClass += ` ${styles.cellHit}`
                  if (status === "miss") cellClass += ` ${styles.cellMiss}`
                  if (status === "sunk") cellClass += ` ${styles.cellSunk}`
                  if (status === "ship")
                    cellClass += ` ${styles.cellFriendlyShip}`

                  return (
                    <button
                      key={`enemy-${x}-${y}`}
                      type="button"
                      onClick={() => handleCellClick(x, y)}
                      disabled={!canFire}
                      className={cellClass}
                      aria-label={`Mục tiêu ${col}${row}`}
                    >
                      {status === "hit" && (
                        <FlameIcon className="size-4 text-red-300 animate-pulse" />
                      )}
                      {status === "sunk" && (
                        <div className="flex flex-col items-center">
                          <FlameIcon className="size-3.5 text-red-200" />
                        </div>
                      )}
                      {status === "miss" && <div className={styles.missPeg} />}
                      {status === "ship" && (
                        <div className="size-2 rounded bg-cyan-400/80" />
                      )}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-2 rounded-full bg-red-500" />
              Đỏ: Bắn trúng
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-2 rounded-full bg-cyan-400" />
              Xanh: Bắn trượt
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block size-2 rounded-full bg-red-700" />
              Viền đỏ: Đã chìm
            </span>
          </div>
        </div>

        {/* FRIENDLY DEFENSE GRID (Right or Mobile Selected) */}
        <div
          className={styles.radarCard}
          data-mobile-active={mobileTab === "friendly"}
        >
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>
              <ShieldIcon className="size-4 text-cyan-400" />
              <span>
                {isSpectator
                  ? (friendlyPlayer?.name ?? "Bên 1")
                  : `Hạm đội phòng thủ (${friendlyPlayer?.name ?? "Bạn"})`}
              </span>
            </div>
            {(!isSpectator || showBothFleets) && (
              <span className="shrink-0 text-xs font-mono text-cyan-400">
                {friendlyBoard.ships.length} TÀU CHIẾN
              </span>
            )}
          </div>

          <div className={styles.gridBoard} style={gridStyle}>
            <div className={styles.coordLabel} />
            {columnLabels.map((col) => (
              <div key={col} className={styles.coordLabel}>
                {col}
              </div>
            ))}

            {rowLabels.map((row, y) => (
              <div key={`friend-row-${row}`} style={{ display: "contents" }}>
                <div className={styles.coordLabel}>{row}</div>
                {columnLabels.map((col, x) => {
                  const cell = toCell(x, y, boardSize)
                  const status = friendlyCellMap.get(cell) || "empty"

                  let cellClass = `${styles.gridCell}`
                  if (status === "ship")
                    cellClass += ` ${styles.cellFriendlyShip}`
                  if (status === "hit") cellClass += ` ${styles.cellHit}`
                  if (status === "miss") cellClass += ` ${styles.cellMiss}`
                  if (status === "sunk") cellClass += ` ${styles.cellSunk}`

                  return (
                    <div
                      key={`friend-${x}-${y}`}
                      className={cellClass}
                      aria-label={`Ô phòng thủ ${col}${row}`}
                    >
                      {status === "hit" && (
                        <FlameIcon className="size-4 text-red-300 animate-pulse" />
                      )}
                      {status === "sunk" && (
                        <FlameIcon className="size-3.5 text-red-200" />
                      )}
                      {status === "miss" && <div className={styles.missPeg} />}
                      {status === "ship" && (
                        <div className="size-2 rounded bg-cyan-500/70" />
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          {!isSpectator && (
            <div className="pt-1 text-xs text-muted-foreground">
              Theo dõi các đợt oanh tạc của đối phương
            </div>
          )}
        </div>
      </div>

      {/* Real-time Combat Feed */}
      <div className={styles.combatFeed}>
        <div className="font-bold text-[11px] text-muted-foreground tracking-wider uppercase">
          Nhật ký chiến trường
        </div>
        {shots.length === 0 ? (
          <div className="text-muted-foreground italic text-xs">
            Chưa có phát đạn nào được khai hỏa...
          </div>
        ) : (
          shots
            .slice(-6)
            .reverse()
            .map((shot, idx) => {
              const shooter = members.find((m) => m.id === shot.by)?.name ?? "Thủy thủ"
              const coords = toCoords(shot.cell, boardSize)
              const coordStr = `${columnLabels[coords.x]}${rowLabels[coords.y]}`
              return (
                <div key={idx} className={styles.combatFeedItem}>
                  <span>[{new Date(shot.at).toLocaleTimeString()}]</span>
                  <span className="font-medium text-foreground">{shooter}</span>
                  <span>bắn vào {coordStr}:</span>
                  {shot.sunk ? (
                    <span className={styles.combatFeedSunk}>
                      🔥 BẮN TRÚNG & ĐÃ LÀM CHÌM TÀU!
                    </span>
                  ) : shot.hit ? (
                    <span className={styles.combatFeedHit}>
                      💥 BẮN TRÚNG MỤC TIÊU!
                    </span>
                  ) : (
                    <span className="text-cyan-400">🌊 Bắn trượt xuống biển</span>
                  )}
                </div>
              )
            })
        )}
      </div>
    </div>
  )
}
