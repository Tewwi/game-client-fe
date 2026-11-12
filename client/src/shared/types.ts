export type Song = {
  id: number
  name: string
  songName?: string
  videoUrl: string
  resourceUrl: string
  ranking?: number
  playCount?: number
  create_at?: string
}

export type ParticipantSnapshot = {
  id: string
  name: string
  isHost: boolean
  isOnline: boolean
  hasVoted: boolean
  score?: number
  correctAnswers?: number
  streak?: number
}

export type ChatMessage = {
  id: string
  participantId: string
  participantName: string
  text: string
  gif: string | null
  sentAt: number
}

export type Ack<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string }
