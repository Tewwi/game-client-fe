import type { LiarBarPending, LiarBarSession } from "./types"

const pendingKey = "liar-bar-pending"
const sessionKey = (code: string) => `liar-bar-session:${code.toUpperCase()}`

export function newResumeToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")
}

export function getLiarBarSession(code: string): LiarBarSession | null {
  try {
    const value = localStorage.getItem(sessionKey(code))
    return value ? (JSON.parse(value) as LiarBarSession) : null
  } catch {
    return null
  }
}

export function storeLiarBarSession(session: LiarBarSession) {
  localStorage.setItem(sessionKey(session.code), JSON.stringify(session))
}

export function clearLiarBarSession(code: string) {
  localStorage.removeItem(sessionKey(code))
}

export function getLiarBarPending(): LiarBarPending | null {
  try {
    const value = localStorage.getItem(pendingKey)
    return value ? (JSON.parse(value) as LiarBarPending) : null
  } catch {
    return null
  }
}

export function storeLiarBarPending(pending: LiarBarPending) {
  localStorage.setItem(pendingKey, JSON.stringify(pending))
}

export function clearLiarBarPending() {
  localStorage.removeItem(pendingKey)
}
