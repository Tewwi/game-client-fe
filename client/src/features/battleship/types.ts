export type ShipDirection = "horizontal" | "vertical"
export type BoardSize = 8 | 10 | 12

export type ShipDefinition = {
  id: string
  name: string
  length: number
  asset: string
}

export type ShipPlacement = {
  x: number
  y: number
  direction: ShipDirection
}

export type PlacedShip = ShipPlacement & {
  id: string
  name: string
  length: number
  cells: number[]
  asset: string
}

export type BattleshipAck<T = Record<string, never>> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } }

export type RoomPhase =
  "lobby" | "preparing" | "playing" | "paused" | "finished" | "closed"

export type MemberRole = "contestant" | "spectator"

export type RoomMember = {
  id: string
  name: string
  seat: 0 | 1 | null
  role: MemberRole
  ready: boolean
  online: boolean
}

export type BoardShip = {
  cells: number[]
  hits: number[]
}

export type PlayerBoard = {
  seat: 0 | 1
  ships: BoardShip[]
}

export type ShotRecord = {
  by: string
  cell: number
  hit: boolean
  sunk: boolean
  at: string
  automatic: boolean
}

export type TournamentMatch = {
  id: string
  round: number
  seat0?: { participantId: string; name: string }
  seat1?: { participantId: string; name: string }
  winnerId?: string | null
  status: "pending" | "playing" | "finished"
}

export type TournamentState = {
  matches: TournamentMatch[]
  currentRound: number
  totalRounds: number
  championId?: string | null
}

export type RoomSnapshot = {
  shipCount?: number
  boardSize?: BoardSize
  code: string
  phase: RoomPhase
  selfId: string
  seat: 0 | 1 | null
  hostId: string
  members: RoomMember[]
  boards: [PlayerBoard, PlayerBoard]
  shots: ShotRecord[]
  turn: 0 | 1 | null
  turnDeadline: string | null
  turnTimeSeconds: number | null
  revealShipsToSpectators?: boolean
  mode: "classic" | "tournament"
  tournament: TournamentState | null
  winner: string | null
  finishReason: string | null
  rematchVotes: string[]
  stateVersion: number
  serverTime: string
}

export type BattleshipSession = {
  code: string
  participantId: string
  resumeToken: string
}

export type BattleshipRoomConfig = {
  shipCount: number
  boardSize: BoardSize
  turnTimeSeconds: number | null
  mode: "classic" | "tournament"
  matchStartMode: "manualReady" | "automatic"
  revealShipsToSpectators: boolean
}
