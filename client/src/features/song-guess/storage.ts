const keyFor = (code: string) => `song-guess-session:${code.toUpperCase()}`

export type StoredSongGuessSession = { participantId: string; token: string; name: string }

export function getSongGuessSession(code: string): StoredSongGuessSession | null {
  if (typeof window === "undefined") return null
  try {
    const value = window.localStorage.getItem(keyFor(code))
    if (!value) return null
    const parsed = JSON.parse(value) as StoredSongGuessSession
    return parsed.participantId && parsed.token ? parsed : null
  } catch {
    return null
  }
}

export function storeSongGuessSession(code: string, session: StoredSongGuessSession) {
  window.localStorage.setItem(keyFor(code), JSON.stringify(session))
}

export function clearSongGuessSession(code: string) {
  window.localStorage.removeItem(keyFor(code))
}
