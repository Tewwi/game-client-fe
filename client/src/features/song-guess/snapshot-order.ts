import type { SongGuessSnapshot } from "./types"

export function isNewerSongGuessSnapshot(current: SongGuessSnapshot | null, next: SongGuessSnapshot) {
  return next.stateVersion > (current?.stateVersion ?? -1)
}

/** Sync can refresh presence without changing the committed game version. */
export function mergeSyncedSongGuessSnapshot(current: SongGuessSnapshot | null, next: SongGuessSnapshot): SongGuessSnapshot | null {
  if (!current || next.stateVersion > current.stateVersion) return next
  if (next.stateVersion < current.stateVersion) return null

  const onlineById = new Map(next.participants.map((participant) => [participant.id, participant.isOnline]))
  return {
    ...current,
    serverTime: next.serverTime,
    participants: current.participants.map((participant) => ({
      ...participant,
      isOnline: onlineById.get(participant.id) ?? participant.isOnline,
    })),
  }
}
