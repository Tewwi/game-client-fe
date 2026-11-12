import type { ChatMessage } from '../contracts/types.js';
import type { ChatMessageDocument } from './chat.types.js';

const ALLOWED_GIF_HOSTS = new Set([
  'media.giphy.com',
  'media0.giphy.com',
  'media1.giphy.com',
  'media2.giphy.com',
  'media3.giphy.com',
  'media4.giphy.com',
]);

export function isAllowedChatGif(value: string): boolean {
  try {
    return ALLOWED_GIF_HOSTS.has(new URL(value).hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function toChatMessage(document: ChatMessageDocument): ChatMessage {
  return {
    id: document.id,
    participantId: document.participantId,
    participantName: document.participantName,
    text: document.text,
    gif: document.gif,
    sentAt: document.sentAt,
  };
}
