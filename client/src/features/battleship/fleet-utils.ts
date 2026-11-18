import type {
  BoardShip,
  BoardSize,
  PlacedShip,
  ShipDefinition,
  ShipDirection,
  ShipPlacement,
  ShotRecord,
} from "./types"

export const GRID_SIZE = 10

export const STANDARD_SHIPS: ShipDefinition[] = [
  {
    id: "carrier",
    name: "Hàng không mẫu hạm",
    length: 5,
    asset: "/ships/ShipBattleshipHull.png",
  },
  {
    id: "battleship",
    name: "Thiết giáp hạm",
    length: 4,
    asset: "/ships/ShipBattleshipHull.png",
  },
  {
    id: "cruiser",
    name: "Tuần dương hạm",
    length: 3,
    asset: "/ships/ShipDestroyerHull.png",
  },
  {
    id: "submarine",
    name: "Tàu ngầm",
    length: 3,
    asset: "/ships/ShipSubMarineHull.png",
  },
  {
    id: "destroyer",
    name: "Tàu khu trục tuần tra",
    length: 2,
    asset: "/ships/ShipPatrolHull.png",
  },
]

export function toCell(x: number, y: number, boardSize: BoardSize = GRID_SIZE): number {
  return y * boardSize + x
}

export function toCoords(cell: number, boardSize: BoardSize = GRID_SIZE): { x: number; y: number } {
  return {
    x: cell % boardSize,
    y: Math.floor(cell / boardSize),
  }
}

export function getShipCells(
  placement: ShipPlacement,
  length: number,
  boardSize: BoardSize = GRID_SIZE
): number[] | null {
  const { x, y, direction } = placement
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    !Number.isInteger(length) ||
    length < 1 ||
    length > boardSize ||
    (direction !== "horizontal" && direction !== "vertical")
  )
    return null
  if (x < 0 || y < 0 || x >= boardSize || y >= boardSize) return null

  if (direction === "horizontal") {
    if (x + length > boardSize) return null
    const cells: number[] = []
    for (let i = 0; i < length; i++) {
      cells.push(toCell(x + i, y, boardSize))
    }
    return cells
  } else {
    if (y + length > boardSize) return null
    const cells: number[] = []
    for (let i = 0; i < length; i++) {
      cells.push(toCell(x, y + i, boardSize))
    }
    return cells
  }
}

export function validateFleet(
  ships: ShipPlacement[],
  shipCount = 5,
  boardSize: BoardSize = GRID_SIZE
): {
  valid: boolean
  error?: string
} {
  if (
    !Number.isInteger(shipCount) ||
    shipCount < 2 ||
    shipCount > 5 ||
    !Array.isArray(ships) ||
    ships.length !== shipCount
  ) {
    return {
      valid: false,
      error: `Hạm đội phải có đúng ${shipCount} tàu chiến`,
    }
  }

  const occupied = new Set<number>()

  for (let i = 0; i < shipCount; i++) {
    const ship = ships[i]
    const def = STANDARD_SHIPS[i]
    if (!ship) {
      return { valid: false, error: `Thiếu cấu hình cho ${def.name}` }
    }

    const cells = getShipCells(ship, def.length, boardSize)
    if (!cells) {
      return {
        valid: false,
        error: `${def.name} (dài ${def.length}) nằm vượt ra ngoài bàn cờ ${boardSize}x${boardSize}`,
      }
    }

    for (const cell of cells) {
      if (occupied.has(cell)) {
        return {
          valid: false,
          error: `${def.name} bị đè lên một vị trí tàu khác`,
        }
      }
      occupied.add(cell)
    }
  }

  return { valid: true }
}

export function generateRandomFleet(shipCount = 5, boardSize: BoardSize = GRID_SIZE): ShipPlacement[] {
  if (!Number.isInteger(shipCount) || shipCount < 2 || shipCount > 5)
    throw new Error("INVALID_FLEET")
  const result: ShipPlacement[] = []
  const occupied = new Set<number>()

  for (const shipDef of STANDARD_SHIPS.slice(0, shipCount)) {
    let placed = false
    let attempts = 0

    while (!placed && attempts < 1000) {
      attempts++
      const direction: ShipDirection =
        Math.random() > 0.5 ? "horizontal" : "vertical"
      const maxX =
        direction === "horizontal" ? boardSize - shipDef.length : boardSize - 1
      const maxY =
        direction === "vertical" ? boardSize - shipDef.length : boardSize - 1

      const x = Math.floor(Math.random() * (maxX + 1))
      const y = Math.floor(Math.random() * (maxY + 1))

      const cells = getShipCells({ x, y, direction }, shipDef.length, boardSize)
      if (!cells) continue

      const hasOverlap = cells.some((c) => occupied.has(c))
      if (!hasOverlap) {
        cells.forEach((c) => occupied.add(c))
        result.push({ x, y, direction })
        placed = true
      }
    }

    if (!placed) {
      // Fallback: restart if collision loop got trapped
      return generateRandomFleet(shipCount, boardSize)
    }
  }

  return result
}

export function buildPlacedShips(placements: ShipPlacement[], boardSize: BoardSize = GRID_SIZE): PlacedShip[] {
  return placements.map((p, idx) => {
    const def = STANDARD_SHIPS[idx]
    const cells = getShipCells(p, def.length, boardSize) ?? []
    return {
      ...p,
      id: def.id,
      name: def.name,
      length: def.length,
      cells,
      asset: def.asset,
    }
  })
}

export type CellDisplayStatus = "empty" | "ship" | "miss" | "hit" | "sunk"

export function getGridStatusMap({
  ships = [],
  shots = [],
  isEnemyGrid = false,
}: {
  ships?: BoardShip[]
  shots?: ShotRecord[]
  isEnemyGrid?: boolean
}): Map<number, CellDisplayStatus> {
  const map = new Map<number, CellDisplayStatus>()

  // Mark sunken ships
  const sunkCells = new Set<number>()
  for (const ship of ships) {
    const isSunk =
      ship.cells.length > 0 &&
      ship.cells.every((c) => ship.hits && ship.hits.includes(c))
    if (isSunk) {
      ship.cells.forEach((c) => sunkCells.add(c))
    }
  }

  // Mark friendly ships or revealed ships
  if (!isEnemyGrid) {
    for (const ship of ships) {
      for (const cell of ship.cells) {
        map.set(cell, "ship")
      }
    }
  }

  // Mark shots
  for (const shot of shots) {
    if (shot.hit) {
      if (shot.sunk || sunkCells.has(shot.cell)) {
        map.set(shot.cell, "sunk")
      } else {
        map.set(shot.cell, "hit")
      }
    } else {
      map.set(shot.cell, "miss")
    }
  }

  // Also ensure any sunken cells get "sunk" mark
  for (const cell of sunkCells) {
    map.set(cell, "sunk")
  }

  return map
}

export const COLUMN_LABELS = "ABCDEFGHIJKL".split("")
export const ROW_LABELS = Array.from({ length: 12 }, (_, index) => String(index + 1))

/** Only build sprites for public ships, or for a board the viewer may inspect. */
export function getBoardShipSprites(
  ships: BoardShip[],
  reveal: boolean,
  boardSize: BoardSize = GRID_SIZE
): (PlacedShip & { isSunk: boolean })[] {
  const definitions = [...STANDARD_SHIPS]
  return ships.flatMap((ship) => {
    const definitionIndex = definitions.findIndex(
      (definition) => definition.length === ship.cells.length
    )
    if (definitionIndex < 0) return []
    const [definition] = definitions.splice(definitionIndex, 1)
    const isSunk = ship.cells.every((cell) => ship.hits.includes(cell))
    if (!reveal && !isSunk) return []
    const cells = [...ship.cells].sort((a, b) => a - b)
    const { x, y } = toCoords(cells[0], boardSize)
    const direction: ShipDirection =
      cells[1] - cells[0] === 1 ? "horizontal" : "vertical"
    const expected = getShipCells({ x, y, direction }, definition.length, boardSize)
    if (!expected || expected.some((cell, index) => cell !== cells[index]))
      return []
    return [{ ...definition, x, y, direction, cells, isSunk }]
  })
}

/** Recover the private fleet supplied by the server, including on reconnect. */
export function restoreFleet(
  ships: BoardShip[],
  shipCount = 5,
  boardSize: BoardSize = GRID_SIZE
): ShipPlacement[] | null {
  if (
    !Number.isInteger(shipCount) ||
    shipCount < 2 ||
    shipCount > 5 ||
    ships.length !== shipCount
  )
    return null
  const remaining = [...ships]
  const placements: ShipPlacement[] = []
  for (const definition of STANDARD_SHIPS.slice(0, shipCount)) {
    const index = remaining.findIndex(
      (ship) => ship.cells.length === definition.length
    )
    if (index < 0) return null
    const [ship] = remaining.splice(index, 1)
    const cells = [...ship.cells].sort((a, b) => a - b)
    const { x, y } = toCoords(cells[0], boardSize)
    const direction = cells[1] - cells[0] === 1 ? "horizontal" : "vertical"
    const placement: ShipPlacement = { x, y, direction }
    const expected = getShipCells(placement, definition.length, boardSize)
    if (!expected || expected.some((cell, i) => cell !== cells[i])) return null
    placements.push(placement)
  }
  return validateFleet(placements, shipCount, boardSize).valid ? placements : null
}
