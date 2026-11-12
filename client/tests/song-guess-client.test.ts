import { afterEach, describe, expect, it, vi } from "vitest"

import { fetchSongGuessRooms, songGuessApiBase, songGuessOrigin, songGuessSocketOrigin, songGuessSocketPath } from "../src/features/song-guess/api"
import { isNewerSongGuessSnapshot, mergeSyncedSongGuessSnapshot } from "../src/features/song-guess/snapshot-order"
import type { SongGuessSnapshot } from "../src/features/song-guess/types"

afterEach(() => vi.unstubAllGlobals())

describe("song-guess client contract", () => {
  it("uses the HTTPS Song Guess API by default", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ rooms: [] }) })
    vi.stubGlobal("fetch", fetchMock)
    expect(await fetchSongGuessRooms()).toEqual([])
    expect(fetchMock).toHaveBeenCalledWith(`${songGuessApiBase}/rooms`, { cache: "no-store" })
    expect(songGuessApiBase).toBe(`${songGuessOrigin}/api/song-guess`)
    expect(songGuessOrigin).toBe("https://api.tewwi.io.vn")
    expect(songGuessSocketOrigin).toBe(songGuessOrigin)
    expect(songGuessSocketPath).toBe("/ws/song-guess/socket.io")
  })

  it("ignores duplicate and out-of-order snapshots", () => {
    const current = { stateVersion: 8 } as SongGuessSnapshot
    expect(isNewerSongGuessSnapshot(current, { stateVersion: 7 } as SongGuessSnapshot)).toBe(false)
    expect(isNewerSongGuessSnapshot(current, { stateVersion: 8 } as SongGuessSnapshot)).toBe(false)
    expect(isNewerSongGuessSnapshot(current, { stateVersion: 9 } as SongGuessSnapshot)).toBe(true)
  })
  it("refreshes online presence at the same game version without changing scores", () => {
    const current = {
      stateVersion: 8,
      serverTime: "2026-11-10T00:00:00.000Z",
      participants: [{ id: "host", isOnline: false, score: 20 }],
    } as SongGuessSnapshot
    const synced = {
      stateVersion: 8,
      serverTime: "2026-11-10T00:00:15.000Z",
      participants: [{ id: "host", isOnline: true, score: 0 }],
    } as SongGuessSnapshot

    expect(mergeSyncedSongGuessSnapshot(current, synced)).toMatchObject({
      stateVersion: 8,
      participants: [{ id: "host", isOnline: true, score: 20 }],
    })
    expect(mergeSyncedSongGuessSnapshot(current, { ...synced, stateVersion: 7 })).toBeNull()
    expect(mergeSyncedSongGuessSnapshot(current, { ...synced, stateVersion: 9 })).toMatchObject({ stateVersion: 9 })
  })

})
