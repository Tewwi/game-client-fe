import type { PublicSongGuessRoom } from "./types"

const configuredOrigin = process.env.NEXT_PUBLIC_SONG_GUESS_API_ORIGIN ?? "https://api.tewwi.io.vn"
const parsedOrigin = new URL(configuredOrigin)
if (parsedOrigin.protocol !== "https:") throw new Error("Song Guess API must use HTTPS")

export const songGuessOrigin = parsedOrigin.origin
export const songGuessApiBase = `${songGuessOrigin}/api/song-guess`
export const songGuessSocketOrigin = songGuessOrigin
export const songGuessSocketPath = "/ws/song-guess/socket.io"

export async function fetchSongGuessRooms(): Promise<PublicSongGuessRoom[]> {
  const response = await fetch(`${songGuessApiBase}/rooms`, { cache: "no-store" })
  if (!response.ok) throw new Error(`ROOMS_HTTP_${response.status}`)
  const body = (await response.json()) as { rooms: PublicSongGuessRoom[] }
  return body.rooms
}
