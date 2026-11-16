import type { SongGuessAck, SongGuessChatMessage } from "./types"

export type ChatContent = { text: string } | { gifUrl: string }

type ChatEmitter = {
  connected: boolean
  timeout(ms: number): {
    emitWithAck(event: string, payload: { requestId: string } & ChatContent): Promise<SongGuessAck<SongGuessChatMessage>>
  }
}

export async function sendChatWithRetry(socket: ChatEmitter, content: ChatContent, requestId: string) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await socket.timeout(5_000).emitWithAck("chat:send", { requestId, ...content })
    } catch {
      if (!socket.connected) return { ok: false, error: "DISCONNECTED" } as const
    }
  }
  return { ok: false, error: "TIMEOUT", retryable: true } as const
}
