import type { ChatMessage } from '../contracts/types.js';

export type ChatMessageDocument = ChatMessage & {
  roomCode: string;
  requestId: string;
  expiresAt: Date;
};
