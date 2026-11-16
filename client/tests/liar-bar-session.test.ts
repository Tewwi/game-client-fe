import { afterEach, describe, expect, it, vi } from "vitest"
import { webcrypto } from "node:crypto"

import { liarBarHealthUrl, liarBarOrigin, liarBarSocketPath } from "../src/features/liar-bar/api"
import {
  clearLiarBarPending,
  clearLiarBarSession,
  getLiarBarPending,
  getLiarBarSession,
  newResumeToken,
  storeLiarBarPending,
  storeLiarBarSession,
} from "../src/features/liar-bar/storage"

afterEach(() => vi.unstubAllGlobals())

describe("Liar Bar session storage", () => {
  it("uses the public gateway routes for health and Socket.IO", () => {
    expect(liarBarHealthUrl).toBe(`${liarBarOrigin}/api/liar-bar/health/ready`)
    expect(liarBarSocketPath).toBe("/ws/liar-bar/socket.io")
  })

  it("generates a 32-byte base64url resume token", () => {
    vi.stubGlobal("crypto", webcrypto)
    const first = newResumeToken()
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(newResumeToken()).not.toBe(first)
  })

  it("keeps a pending command and session for retry and resume", () => {
    const values = new Map<string, string>()
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    })
    const pending = {
      event: "room:join" as const,
      payload: {
        commandId: "id",
        code: "ABCDEF1234",
        name: "A",
        resumeToken: "token",
      },
    }
    storeLiarBarPending(pending)
    expect(getLiarBarPending()).toEqual(pending)
    clearLiarBarPending()
    expect(getLiarBarPending()).toBeNull()

    const session = {
      roomId: "room",
      participantId: "player",
      code: "ABCDEF1234",
      resumeToken: "token",
    }
    storeLiarBarSession(session)
    expect(getLiarBarSession("abcdef1234")).toEqual(session)
    clearLiarBarSession(session.code)
    expect(getLiarBarSession(session.code)).toBeNull()
  })
})
