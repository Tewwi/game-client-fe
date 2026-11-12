import type { SongGuessConfig } from "./types"

export const defaultSongGuessConfig: SongGuessConfig = {
  gameType: "song-guess",
  totalRounds: 10,
  answerTimeSeconds: 30,
  startPercent: 20,
  autoNextRound: false,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
}
