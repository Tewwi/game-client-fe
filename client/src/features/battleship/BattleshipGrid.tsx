"use client"

import { Fragment } from "react"
import { BattleshipExplosion } from "./BattleshipExplosion"
import { BattleshipShipPiece } from "./BattleshipShipPiece"
import type { BoardSize, PlacedShip } from "./types"
import {
  COLUMN_LABELS,
  ROW_LABELS,
  toCell,
  type CellDisplayStatus,
} from "./fleet-utils"
import styles from "./battleship.module.css"

interface BattleshipGridProps {
  boardSize?: BoardSize
  label: string
  cells: Map<number, CellDisplayStatus>
  ships?: (PlacedShip & { isSunk?: boolean })[]
  selectedCells?: number[]
  preview?: { cells: number[]; valid: boolean } | null
  disabled?: boolean
  onSelect?: (x: number, y: number) => void
  onPreview?: (position: { x: number; y: number } | null) => void
  explosions?: { id: number; cell: number }[]
  onExplosionComplete?: (id: number) => void
  isLoser?: boolean
}

const descriptions: Record<CellDisplayStatus, string> = {
  empty: "chưa bắn",
  ship: "tàu",
  hit: "bắn trúng",
  miss: "bắn trượt",
  sunk: "tàu đã chìm",
}

const completeExplosion = () => {}

export function BattleshipGrid({
  boardSize = 10,
  label,
  cells,
  ships = [],
  selectedCells = [],
  preview,
  disabled,
  onSelect,
  onPreview,
  explosions = [],
  onExplosionComplete,
  isLoser = false,
}: BattleshipGridProps) {
  return (
    <div
      className={styles.gridBoard}
      style={{ gridTemplateColumns: `20px repeat(${boardSize}, minmax(0, 1fr))`, gridTemplateRows: `20px repeat(${boardSize}, minmax(0, 1fr))` }}
      role="group"
      aria-label={label}
      onMouseLeave={() => onPreview?.(null)}
    >
      <span />
      {COLUMN_LABELS.slice(0, boardSize).map((column) => (
        <span key={column} className={styles.coordLabel}>
          {column}
        </span>
      ))}
      {ROW_LABELS.slice(0, boardSize).map((row, y) => (
        <Fragment key={row}>
          <span className={styles.coordLabel}>{row}</span>
          {COLUMN_LABELS.slice(0, boardSize).map((column, x) => {
            const cell = toCell(x, y, boardSize)
            const status = cells.get(cell) ?? "empty"
            const selected = selectedCells.includes(cell)
            const previewed = preview?.cells.includes(cell)
            const className = [
              styles.gridCell,
              styles[status],
              selected ? styles.selectedCell : "",
              previewed
                ? preview?.valid
                  ? styles.previewValid
                  : styles.previewInvalid
                : "",
            ].join(" ")
            const content =
              status === "miss"
                ? "•"
                : status === "hit"
                  ? "×"
                  : status === "sunk"
                    ? "✕"
                    : selected && status === "empty"
                      ? "+"
                      : status === "ship" &&
                          !ships.some((ship) => ship.cells.includes(cell))
                        ? "▪"
                        : ""
            const ariaLabel = `${column}${row}: ${onPreview && status === "empty" ? "ô trống" : descriptions[status]}${selected ? ", đang chọn" : ""}`
            return onSelect ? (
              <button
                key={cell}
                type="button"
                className={className}
                aria-label={ariaLabel}
                aria-pressed={selected}
                disabled={disabled || (!onPreview && status !== "empty")}
                onClick={() => onSelect(x, y)}
                onMouseEnter={() => onPreview?.({ x, y })}
                onFocus={() => onPreview?.({ x, y })}
                onBlur={() => onPreview?.(null)}
              >
                <span className={styles.cellMarker}>{content}</span>
              </button>
            ) : (
              <span
                key={cell}
                className={className}
                aria-label={ariaLabel}
                role="img"
              >
                <span className={styles.cellMarker}>{content}</span>
              </span>
            )
          })}
        </Fragment>
      ))}
      <div className={styles.shipLayer} aria-hidden="true" style={{ gridTemplateColumns: `20px repeat(${boardSize}, minmax(0, 1fr))`, gridTemplateRows: `20px repeat(${boardSize}, minmax(0, 1fr))` }}>
        {ships.map((ship) => (
          <BattleshipShipPiece
            key={ship.id}
            ship={ship}
            direction={ship.direction}
            isSunk={ship.isSunk}
            decorative
            className={styles.boardShip}
            style={{
              gridColumn: `${ship.x + 2} / span ${ship.direction === "horizontal" ? ship.length : 1}`,
              gridRow: `${ship.y + 2} / span ${ship.direction === "vertical" ? ship.length : 1}`,
            }}
          />
        ))}
      </div>
      <div className={styles.explosionLayer} aria-hidden="true" style={{ gridTemplateColumns: `20px repeat(${boardSize}, minmax(0, 1fr))`, gridTemplateRows: `20px repeat(${boardSize}, minmax(0, 1fr))` }}>
        {explosions.map((explosion) => (
          <BattleshipExplosion
            key={explosion.id}
            id={explosion.id}
            cell={explosion.cell}
            boardSize={boardSize}
            onComplete={onExplosionComplete ?? completeExplosion}
          />
        ))}
      </div>
      {isLoser && (
        <div className={styles.losingOverlay}>
          <strong>THUA CUỘC</strong>
        </div>
      )}
    </div>
  )
}
