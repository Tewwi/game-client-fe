export type PenaltyMode = "roulette" | "three-lives"
export type Rank = "A" | "K" | "Q" | "Joker"

export type LiarBarAck<T = Record<string, never>> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } }

export type LiarBarReceipt = {
  roomId: string
  participantId: string
  code: string
  appliedVersion: number
}

export type LiarBarSnapshot = {
  roomId: string
  code: string
  stateVersion: number
  serverTime: number
  phase: "lobby" | "playing" | "revealing" | "finished"
  closed: boolean
  closedAt: string | null
  recovering: boolean
  hostId: string | null
  penaltyMode: PenaltyMode
  members: Array<{
    id: string
    name: string
    seat: number | null
    ready: boolean
    online: boolean
    member: boolean
  }>
  game: {
    phase: "playing" | "revealing" | "finished"
    mode: PenaltyMode
    round: number
    target: Exclude<Rank, "Joker">
    players: Array<{
      id: string
      seat: number
      alive: boolean
      lives: number
      chamber: number
      cardCount: number
      hand?: Rank[]
    }>
    turnId: string
    lastPlay: { playerId: string; cardCount: number } | null
    deadline: number
    reveal?: {
      play: { playerId: string; cards: Rank[] }
      challengerId: string
      loserId: string
      eliminated: boolean
      nextId: string | null
    }
    winnerId?: string | null
  } | null
}

export type LiarBarSession = {
  roomId: string
  participantId: string
  code: string
  resumeToken: string
}
export type LiarBarPending = {
  event: "room:create" | "room:join"
  payload: {
    commandId: string
    name: string
    resumeToken: string
    code?: string
    penaltyMode?: PenaltyMode
  }
}
