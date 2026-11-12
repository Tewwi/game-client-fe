"use client"

import { createContext, useContext, useState, type ReactNode } from "react"
import type { Ack, ChatMessage } from "@/shared/types"

export type RoomChatBridge = {
  roomCode?: string
  messages: ChatMessage[]
  onSendChat?: (payload: { text: string } | { gifUrl: string }) => Promise<Ack<ChatMessage>> | void
}

type RoomChatContextValue = {
  roomChat: RoomChatBridge | null
  setRoomChat: (bridge: RoomChatBridge | null) => void
}

const RoomChatContext = createContext<RoomChatContextValue | null>(null)

export function UiModeProvider({ children }: { children: ReactNode }) {
  const [roomChat, setRoomChat] = useState<RoomChatBridge | null>(null)
  return <RoomChatContext.Provider value={{ roomChat, setRoomChat }}>{children}</RoomChatContext.Provider>
}

export function useUiMode() {
  const context = useContext(RoomChatContext)
  if (!context) throw new Error("useUiMode must be used within UiModeProvider")
  return context
}
