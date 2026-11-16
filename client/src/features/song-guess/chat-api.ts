import { songGuessOrigin } from "./api"

export const chatSocketOrigin = songGuessOrigin
export const chatSocketPath = "/ws/chat/socket.io"
export const chatGifsUrl = `${songGuessOrigin}/api/chat/gifs`

export type ChatGif = { id: string; url: string; previewUrl: string; title: string }

export async function searchChatGifs(query: string, signal?: AbortSignal): Promise<ChatGif[]> {
  const response = await fetch(`${chatGifsUrl}?q=${encodeURIComponent(query.trim().slice(0, 100))}`, { signal })
  if (!response.ok) throw new Error(`GIFS_HTTP_${response.status}`)
  const body = (await response.json()) as { gifs: ChatGif[] }
  return body.gifs
}
