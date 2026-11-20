"use client"

import Image from "next/image"
import type { ShipDefinition, ShipDirection } from "./types"
import styles from "./battleship.module.css"

interface BattleshipShipPieceProps {
  ship: ShipDefinition
  direction?: ShipDirection
  isSunk?: boolean
  decorative?: boolean
  selected?: boolean
  onClick?: () => void
  className?: string
  style?: React.CSSProperties
}

export function BattleshipShipPiece({
  ship,
  direction = "horizontal",
  isSunk = false,
  decorative = false,
  selected = false,
  onClick,
  className = "",
  style,
}: BattleshipShipPieceProps) {
  const isVertical = direction === "vertical"

  return (
    <div
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault()
          onClick()
        }
      }}
      className={` ${styles.shipPiece} ${isVertical ? styles.vertical : styles.horizontal} ${selected ? styles.selected : ""} ${isSunk ? styles.sunk : ""} ${onClick ? styles.clickable : ""} ${className} `}
      style={style}
      title={`${ship.name} (${ship.length} ô)`}
    >
      <div className={styles.shipInner}>
        <Image
          src={ship.asset}
          alt={decorative ? "" : ship.name}
          fill
          unoptimized
          className={styles.shipImage}
        />
        {isSunk && !decorative && (
          <div className={styles.sunkOverlay}>
            <span>Đã chìm</span>
          </div>
        )}
      </div>
    </div>
  )
}
