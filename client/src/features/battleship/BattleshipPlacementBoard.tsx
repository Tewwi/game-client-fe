"use client"

import { useEffect, useRef, useState } from "react"
import { CheckIcon, DicesIcon, RotateCwIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { BattleshipGrid } from "./BattleshipGrid"
import { BattleshipShipPiece } from "./BattleshipShipPiece"
import {
  COLUMN_LABELS,
  STANDARD_SHIPS,
  generateRandomFleet,
  getShipCells,
  restoreFleet,
  validateFleet,
  type CellDisplayStatus,
} from "./fleet-utils"
import type { BoardShip, BoardSize, ShipDirection, ShipPlacement } from "./types"
import styles from "./battleship.module.css"

interface BattleshipPlacementBoardProps {
  boardSize: BoardSize
  shipCount: number
  initialShips: BoardShip[]
  onConfirmFleet: (ships: ShipPlacement[]) => Promise<boolean>
  isReady: boolean
  busy: boolean
}

export function BattleshipPlacementBoard({
  boardSize,
  shipCount,
  initialShips,
  onConfirmFleet,
  isReady,
  busy,
}: BattleshipPlacementBoardProps) {
  const fleet = STANDARD_SHIPS.slice(0, shipCount)
  const [placements, setPlacements] = useState<(ShipPlacement | null)[]>(
    () => restoreFleet(initialShips, shipCount, boardSize) ?? fleet.map(() => null)
  )
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [direction, setDirection] = useState<ShipDirection>("horizontal")
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const submitRef = useRef(false)
  const locked = isReady || busy || submitting
  const selectedShip = STANDARD_SHIPS[selectedIndex]
  const placedCount = placements.filter(Boolean).length
  const cells = new Map<number, CellDisplayStatus>()
  const occupied = new Set<number>()
  const visibleShips = placements.flatMap((placement, index) =>
    placement
      ? [
          {
            ...STANDARD_SHIPS[index],
            ...placement,
            cells: getShipCells(placement, STANDARD_SHIPS[index].length, boardSize) ?? [],
          },
        ]
      : []
  )
  placements.forEach((placement, index) => {
    if (!placement) return
    getShipCells(placement, STANDARD_SHIPS[index].length, boardSize)?.forEach((cell) => {
      cells.set(cell, "ship")
      if (index !== selectedIndex) occupied.add(cell)
    })
  })
  const selectedCells = placements[selectedIndex]
    ? (getShipCells(placements[selectedIndex]!, selectedShip.length, boardSize) ?? [])
    : []
  const previewCells = hover
    ? getShipCells({ ...hover, direction }, selectedShip.length, boardSize)
    : null
  const preview =
    hover && !locked
      ? {
          cells: previewCells ?? [hover.y * boardSize + hover.x],
          valid: Boolean(
            previewCells && previewCells.every((cell) => !occupied.has(cell))
          ),
        }
      : null

  const rotate = () => {
    if (!locked)
      setDirection((value) =>
        value === "horizontal" ? "vertical" : "horizontal"
      )
  }
  const selectShip = (index: number) => {
    if (locked) return
    setSelectedIndex(index)
    setHover(null)
    if (placements[index]) setDirection(placements[index]!.direction)
  }
  const place = (x: number, y: number) => {
    if (locked) return
    const span = getShipCells({ x, y, direction }, selectedShip.length, boardSize)
    if (!span) {
      toast.error("Tàu vượt mép bàn. Chọn ô khác hoặc xoay tàu.")
      return
    }
    if (span.some((cell) => occupied.has(cell))) {
      toast.error("Vị trí này chồng lên tàu khác.")
      return
    }
    const next = [...placements]
    next[selectedIndex] = { x, y, direction }
    setPlacements(next)
    const nextIndex = next.findIndex((placement) => !placement)
    if (nextIndex >= 0) setSelectedIndex(nextIndex)
    setHover(null)
  }
  const confirm = async () => {
    if (
      locked ||
      submitRef.current ||
      !placements.every(
        (placement): placement is ShipPlacement => placement !== null
      )
    )
      return
    const validation = validateFleet(placements, shipCount, boardSize)
    if (!validation.valid) {
      toast.error(validation.error)
      return
    }
    submitRef.current = true
    setSubmitting(true)
    try {
      await onConfirmFleet(placements)
    } finally {
      submitRef.current = false
      setSubmitting(false)
    }
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        locked ||
        event.repeat ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        target?.closest("input, textarea, select, [contenteditable='true']")
      )
        return
      if (event.key.toLowerCase() === "r") {
        event.preventDefault()
        setDirection((value) =>
          value === "horizontal" ? "vertical" : "horizontal"
        )
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [locked])

  return (
    <section className={styles.tacticalWrapper} aria-label="Xếp hạm đội">
      <div className={styles.sectionHeading}>
        <div>
          <h2>{isReady ? "Hạm đội đã sẵn sàng" : "Bố trí hạm đội của bạn"}</h2>
          <p>
            {isReady
              ? "Chờ đối thủ hoàn tất đội hình để bắt đầu."
              : "Chọn một tàu, chọn hướng rồi chạm vào ô đầu tàu."}
          </p>
        </div>
        <span className={styles.pill}>
          {placedCount}/{shipCount} tàu đã đặt
        </span>
      </div>
      <div className={styles.placementLayout}>
        <div className={styles.radarCard}>
          <div className={styles.cardHeader}>
            <strong>Vùng biển của bạn</strong>
            <span>{boardSize} × {boardSize} ô</span>
          </div>
          <BattleshipGrid
            boardSize={boardSize}
            label="Bàn xếp tàu"
            cells={cells}
            ships={visibleShips}
            selectedCells={isReady ? [] : selectedCells}
            preview={preview}
            disabled={locked}
            onSelect={place}
            onPreview={setHover}
          />
          <p className={styles.hint}>
            {isReady
              ? "Vị trí tàu chỉ hiển thị với bạn."
              : `${selectedShip.name}: ${selectedShip.length} ô. Tàu có thể đặt sát nhau, không được chồng ô.`}
          </p>
        </div>
        <div className={styles.placementDock}>
          <div className={styles.toolbar}>
            <Button
              variant="outline"
              size="sm"
              disabled={locked}
              onClick={() => {
                setPlacements(generateRandomFleet(shipCount, boardSize))
                setHover(null)
              }}
            >
              <DicesIcon className="size-4" />
              Xếp ngẫu nhiên
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={locked}
              onClick={() => {
                setPlacements(fleet.map(() => null))
                setSelectedIndex(0)
                setHover(null)
              }}
            >
              <Trash2Icon className="size-4" />
              Xóa
            </Button>
          </div>
          <div className={styles.fleetList}>
            {fleet.map((ship, index) => {
              const placement = placements[index]
              return (
                <button
                  type="button"
                  key={ship.id}
                  disabled={locked}
                  aria-pressed={selectedIndex === index}
                  className={`${styles.fleetItem} ${selectedIndex === index ? styles.fleetSelected : ""}`}
                  onClick={() => selectShip(index)}
                >
                  <BattleshipShipPiece
                    ship={ship}
                    className={styles.fleetThumbnail}
                  />
                  <span className={styles.fleetText}>
                    <strong>{ship.name}</strong>
                    <small>
                      {ship.length} ô ·{" "}
                      {placement
                        ? `${COLUMN_LABELS[placement.x]}${placement.y + 1}, ${placement.direction === "horizontal" ? "ngang" : "dọc"}`
                        : "Chưa đặt"}
                    </small>
                  </span>
                  {placement && <CheckIcon className="size-4 shrink-0" />}
                </button>
              )
            })}
          </div>
          <Button variant="outline" disabled={locked} onClick={rotate}>
            <RotateCwIcon className="size-4" />
            {direction === "horizontal" ? "Hướng ngang" : "Hướng dọc"}
            <kbd className={styles.key}>R</kbd>
          </Button>
          <Button
            className={styles.primaryButton}
            disabled={locked || placedCount !== shipCount}
            onClick={() => void confirm()}
          >
            {isReady
              ? "Đã sẵn sàng"
              : submitting
                ? "Đang lưu đội hình…"
                : "Bắt đầu trận đấu"}
          </Button>
          <p className={styles.hint} role="status">
            {isReady
              ? "Trận đấu tự bắt đầu khi cả hai sẵn sàng."
              : placedCount < shipCount
                ? `Đặt thêm ${shipCount - placedCount} tàu để sẵn sàng.`
                : "Bạn vẫn có thể chọn lại từng tàu để đổi vị trí trước khi sẵn sàng."}
          </p>
        </div>
      </div>
    </section>
  )
}
