import { describe, expect, it } from "vitest"
import {
  COLUMN_LABELS,
  ROW_LABELS,
  STANDARD_SHIPS,
  generateRandomFleet,
  getGridStatusMap,
  getBoardShipSprites,
  getShipCells,
  restoreFleet,
  toCell,
  toCoords,
  validateFleet,
} from "../src/features/battleship/fleet-utils"
import {
  generateRequestId,
  generateResumeToken,
} from "../src/features/battleship/storage"
import type {
  ShipPlacement,
  ShotRecord,
} from "../src/features/battleship/types"

describe("battleship fleet utils", () => {
  it("generates, validates and restores the configured two to five ships", () => {
    for (const count of [2, 3, 4, 5]) {
      const fleet = generateRandomFleet(count)
      expect(fleet).toHaveLength(count)
      expect(validateFleet(fleet, count).valid).toBe(true)
      expect(validateFleet(fleet.slice(1), count).valid).toBe(false)
      const ships = fleet
        .map((placement, index) => ({
          cells: getShipCells(placement, STANDARD_SHIPS[index].length)!,
          hits: [],
        }))
        .reverse()
      const restored = restoreFleet(ships, count)
      expect(restored).not.toBeNull()
      expect(validateFleet(restored!, count).valid).toBe(true)
      expect(restoreFleet(ships.slice(1), count)).toBeNull()
    }
  })
  it("only exposes sunk enemy sprites until the board may be revealed", () => {
    const ships = [
      { cells: [4, 3, 2, 1, 0], hits: [0] },
      { cells: [12, 22, 32, 42], hits: [] },
      { cells: [80, 81], hits: [80, 81] },
    ]
    const hidden = getBoardShipSprites(ships, false)
    expect(hidden).toHaveLength(1)
    expect(hidden[0]).toMatchObject({
      asset: "/ships/ShipPatrolHull.png",
      isSunk: true,
      x: 0,
      y: 8,
    })
    const revealed = getBoardShipSprites(ships, true)
    expect(revealed).toHaveLength(3)
    expect(revealed[0]).toMatchObject({
      asset: "/ships/ShipBattleshipHull.png",
      direction: "horizontal",
      x: 0,
      y: 0,
      length: 5,
    })
    expect(revealed[1]).toMatchObject({
      direction: "vertical",
      x: 2,
      y: 1,
      length: 4,
    })
  })

  it("skips incomplete or invalid ship shapes when building sprites", () => {
    expect(
      getBoardShipSprites(
        [
          { cells: [], hits: [] },
          { cells: [9, 10], hits: [] },
          { cells: [0, 3, 8], hits: [] },
        ],
        true
      )
    ).toEqual([])
  })
  it("converts between coordinates and cell index accurately", () => {
    expect(toCell(0, 0)).toBe(0)
    expect(toCell(9, 9)).toBe(99)
    expect(toCell(4, 5)).toBe(54)

    expect(toCoords(0)).toEqual({ x: 0, y: 0 })
    expect(toCoords(99)).toEqual({ x: 9, y: 9 })
    expect(toCoords(54)).toEqual({ x: 4, y: 5 })

    expect(COLUMN_LABELS.length).toBe(12)
    expect(ROW_LABELS.length).toBe(12)
  })

  it("uses each room board size for placement and restored ships", () => {
    for (const boardSize of [8, 10, 12] as const) {
      const fleet = generateRandomFleet(5, boardSize)
      expect(validateFleet(fleet, 5, boardSize).valid).toBe(true)
      const ships = fleet.map((placement, index) => ({
        cells: getShipCells(placement, STANDARD_SHIPS[index].length, boardSize)!,
        hits: [],
      }))
      expect(restoreFleet(ships, 5, boardSize)).toEqual(fleet)
      expect(toCell(boardSize - 1, boardSize - 1, boardSize)).toBe(boardSize ** 2 - 1)
      expect(toCoords(boardSize ** 2 - 1, boardSize)).toEqual({ x: boardSize - 1, y: boardSize - 1 })
      expect(getShipCells({ x: boardSize - 4, y: boardSize - 1, direction: "horizontal" }, 5, boardSize)).toBeNull()
    }
  })

  it("calculates ship cell spans properly for horizontal and vertical directions", () => {
    const horizontalCells = getShipCells(
      { x: 2, y: 3, direction: "horizontal" },
      4
    )
    expect(horizontalCells).toEqual([32, 33, 34, 35])

    const verticalCells = getShipCells({ x: 2, y: 3, direction: "vertical" }, 4)
    expect(verticalCells).toEqual([32, 42, 52, 62])

    // Out of bounds detection
    expect(getShipCells({ x: 8, y: 0, direction: "horizontal" }, 4)).toBeNull()
    expect(getShipCells({ x: 0, y: 8, direction: "vertical" }, 4)).toBeNull()
    expect(getShipCells({ x: -1, y: 0, direction: "horizontal" }, 3)).toBeNull()
  })

  it("validates fleet layouts according to official battleship rules", () => {
    const validFleet = [
      { x: 0, y: 0, direction: "horizontal" as const }, // Carrier 5: (0,0)..(4,0)
      { x: 0, y: 2, direction: "horizontal" as const }, // Battleship 4: (0,2)..(3,2)
      { x: 0, y: 4, direction: "horizontal" as const }, // Cruiser 3: (0,4)..(2,4)
      { x: 0, y: 6, direction: "horizontal" as const }, // Submarine 3: (0,6)..(2,6)
      { x: 0, y: 8, direction: "horizontal" as const }, // Destroyer 2: (0,8)..(1,8)
    ]
    expect(validateFleet(validFleet)).toEqual({ valid: true })

    // Overlapping ships
    const overlappingFleet = [
      { x: 0, y: 0, direction: "horizontal" as const },
      { x: 2, y: 0, direction: "vertical" as const }, // Collides at (2,0)
      { x: 0, y: 4, direction: "horizontal" as const },
      { x: 0, y: 6, direction: "horizontal" as const },
      { x: 0, y: 8, direction: "horizontal" as const },
    ]
    const overlapRes = validateFleet(overlappingFleet)
    expect(overlapRes.valid).toBe(false)

    // Out of bounds
    const outOfBoundsFleet = [
      { x: 7, y: 0, direction: "horizontal" as const }, // 7 + 5 = 12 > 10
      { x: 0, y: 2, direction: "horizontal" as const },
      { x: 0, y: 4, direction: "horizontal" as const },
      { x: 0, y: 6, direction: "horizontal" as const },
      { x: 0, y: 8, direction: "horizontal" as const },
    ]
    expect(validateFleet(outOfBoundsFleet).valid).toBe(false)
  })

  it("generates a random valid fleet reliably with 5 distinct ships", () => {
    for (let testRun = 0; testRun < 20; testRun++) {
      const fleet = generateRandomFleet()
      expect(fleet.length).toBe(STANDARD_SHIPS.length)
      const validation = validateFleet(fleet)
      expect(validation.valid).toBe(true)
    }
  })

  it("generates valid resume token and request id format", () => {
    const resumeToken = generateResumeToken()
    expect(resumeToken.length).toBe(43)
    expect(resumeToken).toMatch(/^[A-Za-z0-9_-]+$/)

    const requestId = generateRequestId()
    expect(requestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    )
  })

  it("rejects non-integer, non-finite and invalid placement values", () => {
    for (const x of [NaN, Infinity, 0.5]) {
      expect(getShipCells({ x, y: 0, direction: "horizontal" }, 3)).toBeNull()
    }
    expect(getShipCells({ x: 0, y: 0.5, direction: "vertical" }, 3)).toBeNull()
    expect(
      getShipCells(
        { x: 0, y: 0, direction: "diagonal" } as unknown as ShipPlacement,
        3
      )
    ).toBeNull()
    for (const length of [0, -1, 1.5, NaN, 11]) {
      expect(
        getShipCells({ x: 0, y: 0, direction: "horizontal" }, length)
      ).toBeNull()
    }
  })

  it("restores a complete fleet from unordered private server cells", () => {
    const fleet = generateRandomFleet()
    const ships = fleet
      .map((placement, index) => ({
        cells: getShipCells(placement, STANDARD_SHIPS[index].length)!.reverse(),
        hits: [],
      }))
      .reverse()
    const restored = restoreFleet(ships)
    expect(restored).not.toBeNull()
    expect(validateFleet(restored!).valid).toBe(true)
    const restoredCells = restored!
      .flatMap((placement, index) =>
        getShipCells(placement, STANDARD_SHIPS[index].length)!
      )
      .sort((a, b) => a - b)
    expect(restoredCells).toEqual(
      ships.flatMap((ship) => ship.cells).sort((a, b) => a - b)
    )
  })

  it("does not restore hidden, incomplete or malformed server fleets", () => {
    expect(restoreFleet([])).toBeNull()
    const ships = STANDARD_SHIPS.map((ship, index) => ({
      cells: Array.from(
        { length: ship.length },
        (_, offset) => index * 20 + offset
      ),
      hits: [],
    }))
    ships[0].cells = [0, 1, 2, 3, 15]
    expect(restoreFleet(ships)).toBeNull()
    ships[0].cells = [0, 1, 2, 3, 4]
    ships[1].cells = [0, 10, 20, 30]
    expect(restoreFleet(ships)).toBeNull()
  })

  it("keeps unhit enemy cells hidden and displays hit, miss and sunk cells", () => {
    const ships = [
      { cells: [0, 1], hits: [0] },
      { cells: [20, 21], hits: [20, 21] },
    ]
    const shots: ShotRecord[] = [
      {
        by: "captain",
        cell: 0,
        hit: true,
        sunk: false,
        at: "",
        automatic: false,
      },
      {
        by: "captain",
        cell: 10,
        hit: false,
        sunk: false,
        at: "",
        automatic: false,
      },
      {
        by: "captain",
        cell: 20,
        hit: true,
        sunk: false,
        at: "",
        automatic: false,
      },
      {
        by: "captain",
        cell: 21,
        hit: true,
        sunk: true,
        at: "",
        automatic: false,
      },
    ]
    const enemy = getGridStatusMap({ ships, shots, isEnemyGrid: true })
    expect(enemy.has(1)).toBe(false)
    expect(enemy.get(0)).toBe("hit")
    expect(enemy.get(10)).toBe("miss")
    expect(enemy.get(20)).toBe("sunk")
    expect(enemy.get(21)).toBe("sunk")
    expect(getGridStatusMap({ ships, shots }).get(1)).toBe("ship")
    expect(getGridStatusMap({ shots, isEnemyGrid: true }).get(21)).toBe("sunk")
  })
})
