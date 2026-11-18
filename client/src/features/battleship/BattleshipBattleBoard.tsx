"use client"

import { useRef, useState } from "react"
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
import type { PlayerBoard, RoomMember, ShotRecord } from "./types"
import styles from "./battleship.module.css"

interface BattleshipBattleBoardProps {
  shipCount: number
  mySeat: 0 | 1 | null
  turnSeat: 0 | 1 | null
  boards: [PlayerBoard, PlayerBoard]
  shots: ShotRecord[]
  members: RoomMember[]
  isSpectator: boolean
  onFire: (x: number, y: number) => Promise<boolean>
  busy: boolean
  isFinished?: boolean
  isPaused?: boolean
}

export function BattleshipBattleBoard({
  shipCount,
  mySeat,
  turnSeat,
  boards,
  shots,
  members,
  isSpectator,
  onFire,
  busy,
  isFinished = false,
  isPaused = false,
}: BattleshipBattleBoardProps) {
  const [selection, setSelection] = useState<{
    cell: number
    shotCount: number
  } | null>(null)
  const firingRef = useRef(false)
  const friendlySeat = mySeat ?? 0
  const enemySeat = friendlySeat === 0 ? 1 : 0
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
  const friendlyShots = shots.filter((shot) => shot.by === enemyPlayer?.id)
  const enemyShots = shots.filter((shot) => shot.by === friendlyPlayer?.id)
  const friendlyMap = getGridStatusMap({
    ships: boards[friendlySeat].ships,
    shots: friendlyShots,
    isEnemyGrid: isSpectator && !isFinished,
  })
  const enemyMap = getGridStatusMap({
    ships: boards[enemySeat].ships,
    shots: enemyShots,
    isEnemyGrid: !isFinished,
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
  const targetCoords = target === null ? null : toCoords(target)
  const targetLabel = targetCoords
    ? `${COLUMN_LABELS[targetCoords.x]}${targetCoords.y + 1}`
    : null
  const activePlayer = members.find((member) => member.seat === turnSeat)
  const lastShot = shots.at(-1)
  const earnedExtraShot =
    isMyTurn && lastShot?.by === friendlyPlayer?.id && lastShot?.hit
  const turnMessage = isFinished
    ? "Trận đấu đã kết thúc"
    : isPaused
      ? "Trận đấu đang tạm dừng"
      : isSpectator
        ? `Lượt của ${activePlayer?.name ?? "người chơi"}`
        : isMyTurn
          ? earnedExtraShot
            ? lastShot.sunk
              ? "Chìm tàu! Bạn được bắn tiếp"
              : "Bắn trúng! Bạn được bắn tiếp"
            : "Đến lượt bạn khai hỏa"
          : `Chờ ${enemyPlayer?.name ?? "đối thủ"} khai hỏa`
  const fire = async () => {
    if (!canFire || !targetCoords || firingRef.current) return
    firingRef.current = true
    try {
      if (await onFire(targetCoords.x, targetCoords.y)) setSelection(null)
    } finally {
      firingRef.current = false
    }
  }

  return (
    <section className={styles.tacticalWrapper} aria-label="Trận hải chiến">
      <div
        className={`${styles.turnBanner} ${isMyTurn ? styles.myTurnActive : ""}`}
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {isMyTurn ? (
          <span
            key={`turn-${shots.length}`}
            className={styles.turnSignal}
            aria-hidden="true"
          >
            <CrosshairIcon className="size-6" />
          </span>
        ) : (
          <ShieldIcon className="size-6 shrink-0" />
        )}
        <div>
          <strong>{turnMessage}</strong>
          <p>
            {isPaused
              ? "Chờ kết nối của người chơi được khôi phục."
              : isFinished
                ? "Xem lại bàn chơi và nhật ký bên dưới."
                : isSpectator
                  ? "Bạn đang theo dõi trận đấu. Vị trí tàu chưa lộ được giữ kín."
                  : isMyTurn
                    ? "Chọn ô rồi nhấn Khai hỏa. Bắn trúng được bắn tiếp, bắn trượt sẽ đổi lượt."
                    : "Bạn có thể xem lại các phát bắn trong lúc chờ."}
          </p>
        </div>
      </div>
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
            label={`Vùng biển ${enemyPlayer?.name ?? "đối thủ"}`}
            cells={enemyMap}
            ships={getBoardShipSprites(boards[enemySeat].ships, isFinished)}
            selectedCells={canFire && target !== null ? [target] : []}
            disabled={!canFire}
            onSelect={
              isSpectator
                ? undefined
                : (x, y) => {
                    if (canFire)
                      setSelection({
                        cell: toCell(x, y),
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
            label={`Vùng biển ${friendlyPlayer?.name ?? "của bạn"}`}
            cells={friendlyMap}
            ships={getBoardShipSprites(
              boards[friendlySeat].ships,
              !isSpectator || isFinished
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
                const coordinates = toCoords(shot.cell)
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
