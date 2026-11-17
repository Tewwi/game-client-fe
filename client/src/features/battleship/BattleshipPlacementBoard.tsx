"use client"

import { useEffect, useMemo, useState } from "react"
import {
  CheckCircle2Icon,
  DicesIcon,
  RotateCwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  COLUMN_LABELS,
  ROW_LABELS,
  STANDARD_SHIPS,
  generateRandomFleet,
  getShipCells,
  toCell,
  validateFleet,
} from "./fleet-utils"
import type { ShipDefinition, ShipDirection, ShipPlacement } from "./types"
import { BattleshipShipPiece } from "./BattleshipShipPiece"
import styles from "./battleship.module.css"

interface BattleshipPlacementBoardProps {
  onSaveFleet: (ships: ShipPlacement[]) => Promise<boolean>
  onSetReady: () => Promise<boolean>
  isReady: boolean
  hasPlaced: boolean
  busy: boolean
}

export function BattleshipPlacementBoard({
  onSaveFleet,
  onSetReady,
  isReady,
  hasPlaced,
  busy,
}: BattleshipPlacementBoardProps) {
  const [placements, setPlacements] = useState<(ShipPlacement | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ])
  const [selectedShipIndex, setSelectedShipIndex] = useState<number>(0)
  const [direction, setDirection] = useState<ShipDirection>("horizontal")
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(
    null
  )

  // Hotkey R to rotate direction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "r" || e.key === "R") {
        setDirection((prev) =>
          prev === "horizontal" ? "vertical" : "horizontal"
        )
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [])

  // Auto initialize with random fleet if empty
  const handleRandomize = () => {
    const randomFleet = generateRandomFleet()
    setPlacements(randomFleet)
    toast.success("Đã xếp hạm đội ngẫu nhiên")
  }

  const handleReset = () => {
    setPlacements([null, null, null, null, null])
    setSelectedShipIndex(0)
  }

  const currentShipDef: ShipDefinition | undefined =
    STANDARD_SHIPS[selectedShipIndex]

  // Calculate occupied cells by already placed ships (excluding currently selected ship if re-placing)
  const occupiedCells = useMemo(() => {
    const occupied = new Set<number>()

    placements.forEach((p, idx) => {
      if (!p || idx === selectedShipIndex) return
      const def = STANDARD_SHIPS[idx]
      const cells = getShipCells(p, def.length)
      if (cells) {
        cells.forEach((c) => {
          occupied.add(c)
        })
      }
    })

    return occupied
  }, [placements, selectedShipIndex])

  // Hover preview cells
  const hoverState = useMemo(() => {
    if (!hoverCoord || !currentShipDef || isReady) return null
    const cells = getShipCells(
      { x: hoverCoord.x, y: hoverCoord.y, direction },
      currentShipDef.length
    )
    if (!cells) return { cells: [], valid: false }

    const collides = cells.some((c) => occupiedCells.has(c))
    return {
      cells,
      valid: !collides,
    }
  }, [hoverCoord, currentShipDef, direction, occupiedCells, isReady])

  const handleCellClick = (x: number, y: number) => {
    if (isReady || busy) return
    if (!currentShipDef) return

    const cells = getShipCells(
      { x, y, direction },
      currentShipDef.length
    )
    if (!cells) {
      toast.error("Vượt ra ngoài biên bàn cờ 10x10")
      return
    }

    const collides = cells.some((c) => occupiedCells.has(c))
    if (collides) {
      toast.error("Không được đặt đè lên vị trí tàu khác")
      return
    }

    const nextPlacements = [...placements]
    nextPlacements[selectedShipIndex] = { x, y, direction }
    setPlacements(nextPlacements)

    // Automatically select next unplaced ship
    const nextUnplaced = nextPlacements.findIndex((p, idx) => !p && idx !== selectedShipIndex)
    if (nextUnplaced !== -1) {
      setSelectedShipIndex(nextUnplaced)
    }
  }

  const allPlaced = placements.every((p): p is ShipPlacement => p !== null)
  const validation = allPlaced ? validateFleet(placements) : { valid: false }

  const handleConfirmFleet = async () => {
    if (!allPlaced || !validation.valid) {
      toast.error(validation.error || "Chưa đặt đủ 5 tàu chiến")
      return
    }
    const ok = await onSaveFleet(placements)
    if (ok) {
      toast.success("Đã chốt vị trí hạm đội thành công!")
    }
  }

  const handleReadyToggle = async () => {
    if (!hasPlaced) {
      toast.error("Bạn cần bấm 'Lưu đội hình' trước khi Sẵn sàng")
      return
    }
    await onSetReady()
  }

  return (
    <div className={styles.tacticalWrapper}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: 10x10 Placement Grid */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className={styles.radarCard} style={{ width: "100%", maxWidth: "520px" }}>
            <div className={styles.cardHeader}>
              <div className={styles.cardTitle}>
                <span className="text-cyan-400">⚓</span>
                <span>Bàn dàn quân Hải chiến (10x10)</span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDirection((d) =>
                      d === "horizontal" ? "vertical" : "horizontal"
                    )
                  }
                  disabled={isReady}
                  title="Nhấn phím R để xoay nhanh"
                  className="gap-1.5 text-xs h-8"
                >
                  <RotateCwIcon className="size-3.5" />
                  <span>
                    Hướng: {direction === "horizontal" ? "Ngang" : "Dọc"} (R)
                  </span>
                </Button>
              </div>
            </div>

            {/* Grid */}
            <div
              className={styles.gridBoard}
              onMouseLeave={() => setHoverCoord(null)}
            >
              {/* Corner */}
              <div className={styles.coordLabel} />
              {/* Columns A-J */}
              {COLUMN_LABELS.map((col) => (
                <div key={col} className={styles.coordLabel}>
                  {col}
                </div>
              ))}

              {/* Rows 1-10 */}
              {ROW_LABELS.map((row, y) => (
                <div key={`row-${row}`} style={{ display: "contents" }}>
                  <div className={styles.coordLabel}>{row}</div>
                  {COLUMN_LABELS.map((col, x) => {
                    const cell = toCell(x, y)
                    const isOccupied = occupiedCells.has(cell)
                    const isHovered = hoverState?.cells.includes(cell)
                    const isValidHover = hoverState?.valid
                    const isCurrentShipCell =
                      placements[selectedShipIndex] &&
                      getShipCells(
                        placements[selectedShipIndex]!,
                        STANDARD_SHIPS[selectedShipIndex].length
                      )?.includes(cell)

                    let cellClass = styles.gridCell
                    if (isCurrentShipCell) {
                      cellClass += ` ${styles.cellFriendlyShip} ${styles.selected}`
                    } else if (isOccupied) {
                      cellClass += ` ${styles.cellFriendlyShip}`
                    }

                    if (isHovered) {
                      cellClass += isValidHover
                        ? ` ${styles.placementGridHoverValid}`
                        : ` ${styles.placementGridHoverInvalid}`
                    }

                    return (
                      <button
                        key={`${x}-${y}`}
                        type="button"
                        onClick={() => handleCellClick(x, y)}
                        onMouseEnter={() => setHoverCoord({ x, y })}
                        disabled={isReady}
                        className={cellClass}
                        aria-label={`Ô ${col}${row}`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <span>Rê chuột để xem vùng đặt, nhấp để chốt tàu.</span>
              <span>Phím tắt: [R] xoay hướng</span>
            </div>
          </div>
        </div>

        {/* Right Column: Fleet Dock & Controls */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className={styles.placementDock}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-wide text-foreground">
                Hạm đội chiến hạm (5 tàu)
              </h3>
              <div className="flex gap-1.5">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleRandomize}
                  disabled={isReady || busy}
                  className="gap-1 text-xs h-7 px-2"
                >
                  <DicesIcon className="size-3 text-cyan-400" />
                  Xếp ngẫu nhiên
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleReset}
                  disabled={isReady || busy}
                  className="text-xs h-7 px-2 text-muted-foreground hover:text-destructive"
                >
                  <Trash2Icon className="size-3" />
                  Đặt lại
                </Button>
              </div>
            </div>

            {/* Ship list */}
            <div className="flex flex-col gap-2">
              {STANDARD_SHIPS.map((ship, idx) => {
                const placement = placements[idx]
                const isSelected = selectedShipIndex === idx
                return (
                  <div
                    key={ship.id}
                    onClick={() => !isReady && setSelectedShipIndex(idx)}
                    className={`
                      p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between
                      ${
                        isSelected
                          ? "border-cyan-500 bg-cyan-950/30"
                          : "border-border/60 hover:border-cyan-500/50 bg-background/40"
                      }
                    `}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-8 relative flex items-center justify-center">
                        <BattleshipShipPiece
                          ship={ship}
                          direction="horizontal"
                          className="w-full h-full"
                        />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-foreground">
                          {ship.name}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {ship.length} ô ·{" "}
                          {placement
                            ? `Đã đặt tại ${COLUMN_LABELS[placement.x]}${
                                ROW_LABELS[placement.y]
                              } (${
                                placement.direction === "horizontal"
                                  ? "Ngang"
                                  : "Dọc"
                              })`
                            : "Chưa đặt"}
                        </div>
                      </div>
                    </div>
                    <div>
                      {placement ? (
                        <CheckCircle2Icon className="size-4 text-emerald-400" />
                      ) : (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono">
                          Trống
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Confirmation actions */}
            <div className="pt-2 flex flex-col gap-2">
              {!hasPlaced ? (
                <Button
                  onClick={() => void handleConfirmFleet()}
                  disabled={!allPlaced || !validation.valid || busy}
                  className="w-full font-bold bg-cyan-600 hover:bg-cyan-500 text-white"
                >
                  {allPlaced ? "Chốt vị trí hạm đội" : "Hãy đặt đủ 5 tàu"}
                </Button>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/40 text-emerald-300 text-xs">
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2Icon className="size-4 text-emerald-400" />
                      Đã lưu hạm đội lên máy chủ
                    </span>
                    <button
                      type="button"
                      disabled={isReady || busy}
                      onClick={() => handleConfirmFleet()}
                      className="underline text-emerald-400 hover:text-emerald-200"
                    >
                      Đổi lại
                    </button>
                  </div>
                  <Button
                    onClick={() => void handleReadyToggle()}
                    disabled={busy || isReady}
                    className={`w-full font-bold text-white ${
                      isReady
                        ? "bg-emerald-600 hover:bg-emerald-600 cursor-default"
                        : "bg-primary hover:bg-primary/90"
                    }`}
                  >
                    {isReady ? "Đã sẵn sàng chiến đấu (Chờ đối thủ...)" : "Sẵn sàng ra trận"}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
