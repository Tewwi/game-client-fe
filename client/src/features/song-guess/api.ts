import type { PublicSongGuessRoom } from "./types"

/** Public HTTP and Socket.IO paths for the independent Song Guess backend. */
export const songGuessOrigin = (process.env.NEXT_PUBLIC_SONG_GUESS_API_ORIGIN ?? "http://localhost:3001")
  .replace(/\/$/, "")
export const songGuessApiBase = (process.env.NEXT_PUBLIC_SONG_GUESS_API_BASE ?? `${songGuessOrigin}/api`).replace(/\/$/, "")
export const catalogApiBase = `${songGuessOrigin}/api/catalog`
export const songGuessSocketOrigin = songGuessOrigin
export const songGuessSocketPath = process.env.NEXT_PUBLIC_SONG_GUESS_SOCKET_PATH ?? "/socket.io"

export async function fetchSongGuessRooms(): Promise<PublicSongGuessRoom[]> {
  const response = await fetch(`${songGuessApiBase}/rooms`, { cache: "no-store" })
  if (!response.ok) throw new Error(`ROOMS_HTTP_${response.status}`)
  const body = (await response.json()) as { rooms: PublicSongGuessRoom[] }
  return body.rooms
}
