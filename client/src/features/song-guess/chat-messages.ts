import type { SongGuessChatMessage } from "./types"

export function mergeChatMessages(current: SongGuessChatMessage[], incoming: SongGuessChatMessage[]) {
  const byId = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) byId.set(message.id, message)
  return [...byId.values()]
    .sort((a, b) => a.sentAt.localeCompare(b.sentAt) || a.id.localeCompare(b.id))
    .slice(-100)
}
