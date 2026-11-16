import { afterEach, describe, expect, it, vi } from "vitest"

import { chatGifsUrl, chatSocketOrigin, chatSocketPath, searchChatGifs } from "../src/features/song-guess/chat-api"
import { mergeChatMessages } from "../src/features/song-guess/chat-messages"
import { sendChatWithRetry } from "../src/features/song-guess/chat-send"
import { songGuessOrigin } from "../src/features/song-guess/api"
import type { SongGuessChatMessage } from "../src/features/song-guess/types"

afterEach(() => vi.unstubAllGlobals())

const message = (id: string, sentAt: string, text = id): SongGuessChatMessage => ({
  id, sentAt, text, participantId: "p1", participantName: "A", gif: null,
})

describe("Chat Service client contract", () => {
  it("uses the chat gateway and encodes GIF searches", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ gifs: [] }) })
    vi.stubGlobal("fetch", fetchMock)
    expect(chatSocketOrigin).toBe(songGuessOrigin)
    expect(chatSocketPath).toBe("/ws/chat/socket.io")
    expect(await searchChatGifs("  mèo vui  ")).toEqual([])
    expect(fetchMock).toHaveBeenCalledWith(`${chatGifsUrl}?q=m%C3%A8o%20vui`, { signal: undefined })
  })

  it("deduplicates ACK, broadcast and history, ordering equal timestamps by ID", () => {
    const time = "2026-11-16T00:00:00.000Z"
    expect(mergeChatMessages([message("b", time)], [message("a", time), message("b", time, "updated")]))
      .toEqual([message("a", time), message("b", time, "updated")])
  })

  it("keeps only the newest 100 messages", () => {
    const messages = Array.from({ length: 105 }, (_, index) => message(String(index).padStart(3, "0"), "2026-11-16T00:00:00.000Z"))
    expect(mergeChatMessages([], messages)).toHaveLength(100)
    expect(mergeChatMessages([], messages)[0].id).toBe("005")
  })

  it("retries an ACK timeout with the same request ID and content", async () => {
    const emitWithAck = vi.fn().mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce({ ok: true, data: message("m1", "2026-11-16T00:00:00.000Z") })
    const socket = { connected: true, timeout: vi.fn().mockReturnValue({ emitWithAck }) }
    const result = await sendChatWithRetry(socket, { text: "hello" }, "request-1")
    expect(result.ok).toBe(true)
    expect(emitWithAck).toHaveBeenCalledTimes(2)
    expect(emitWithAck).toHaveBeenNthCalledWith(1, "chat:send", { requestId: "request-1", text: "hello" })
    expect(emitWithAck).toHaveBeenNthCalledWith(2, "chat:send", { requestId: "request-1", text: "hello" })
  })
})
