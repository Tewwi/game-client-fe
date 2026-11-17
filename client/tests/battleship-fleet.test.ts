import { describe, expect, it } from "vitest"
import {
  COLUMN_LABELS,
  GRID_SIZE,
  ROW_LABELS,
  STANDARD_SHIPS,
  generateRandomFleet,
  getShipCells,
  toCell,
  toCoords,
  validateFleet,
} from "../src/features/battleship/fleet-utils"
import {
  generateRequestId,
  generateResumeToken,
} from "../src/features/battleship/storage"

describe("battleship fleet utils", () => {
  it("converts between coordinates and cell index accurately", () => {
    expect(toCell(0, 0)).toBe(0)
    expect(toCell(9, 9)).toBe(99)
    expect(toCell(4, 5)).toBe(54)

    expect(toCoords(0)).toEqual({ x: 0, y: 0 })
    expect(toCoords(99)).toEqual({ x: 9, y: 9 })
    expect(toCoords(54)).toEqual({ x: 4, y: 5 })

    expect(COLUMN_LABELS.length).toBe(GRID_SIZE)
    expect(ROW_LABELS.length).toBe(GRID_SIZE)
  })

  it("calculates ship cell spans properly for horizontal and vertical directions", () => {
    const horizontalCells = getShipCells({ x: 2, y: 3, direction: "horizontal" }, 4)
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
})
