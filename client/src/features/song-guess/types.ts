export type SongGuessPhase = "lobby" | "countdown" | "playing" | "settling" | "roundReveal" | "finished" | "paused"

export type SongGuessConfig = {
  gameType: "song-guess"
  totalRounds: number
  answerTimeSeconds: number
  startPercent: number
  autoNextRound: boolean
  keepMusicFullTime: boolean
  progressiveThumbnailReveal: boolean
  comboStreakEnabled: boolean
}

export type PublicSongGuessRoom = {
  code: string
  phase: SongGuessPhase
  participantCount: number
  onlineCount: number
  hostName: string | null
  createdAt: string
  updatedAt: string
}

export type SongGuessResultEntry = {
  participantId: string
  participantName: string
  answer: string
  correct: boolean
  points: number
  matched: number
  total: number
  streak: number
  comboApplied: boolean
}

export type SongGuessSnapshot = {
  code: string
  phase: SongGuessPhase
  config: SongGuessConfig
  stateVersion: number
  serverTime: string
  viewer: { id: string; name: string; isHost: boolean } | null
  participants: Array<{
    id: string
    name: string
    isHost: boolean
    isOnline: boolean
    score: number
    correctAnswers: number
    streak: number
  }>
  round: {
    id: string
    revision: number
    roundNumber: number
    totalRounds: number
    mediaUrl: string
    thumbnailUrl: string | null
    startedAt: string
    deadlineAt: string
    acceptanceDeadlineAt: string
    playbackElapsedMs: number
    submittedCount: number
    viewerAnswered: boolean
  } | null
  reveal: {
    roundId: string
    roundNumber: number
    revealedAt: string
    songName: string
    displayName: string
    resourceUrl: string
    results: SongGuessResultEntry[]
    viewerPoints: number
    viewerCorrect: boolean
    viewerStreak: number
  } | null
}

export type SongGuessChatMessage = {
  id: string
  participantId: string
  participantName: string
  text: string
  gif: string | null
  sentAt: string
}

export type SongGuessAck<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; retryable?: boolean }

export type SongGuessSession = {
  code: string
  participantId: string
  token: string
  snapshot: SongGuessSnapshot
}

export type SongGuessAnswerResult = {
  correct: boolean
  points: number
  matched: number
  total: number
  streak: number
  comboApplied: boolean
}
