import type { BattleshipSession } from "./types"

const sessionKey = (code: string) => `battleship-session:${code.toUpperCase()}`

export function generateResumeToken(): string {
  const bytes = new Uint8Array(32)
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 32; i++) {
      bytes[i] = Math.floor(Math.random() * 256)
    }
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

export function generateRequestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

export function getBattleshipSession(code: string): BattleshipSession | null {
  if (typeof window === "undefined") return null
  try {
    const value = localStorage.getItem(sessionKey(code))
    return value ? (JSON.parse(value) as BattleshipSession) : null
  } catch {
    return null
  }
}

export function storeBattleshipSession(session: BattleshipSession): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(sessionKey(session.code), JSON.stringify(session))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBattleshipSession(code: string): void {
  if (typeof window === "undefined") return
  try {
    localStorage.removeItem(sessionKey(code))
  } catch {
    // Ignore
  }
}
