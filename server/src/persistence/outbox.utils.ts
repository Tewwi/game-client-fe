import { randomUUID } from 'node:crypto';
import type { RoomDocument } from '../rooms/room.document.js';
import type { OutboxDocument } from './outbox.document.js';

export function createRoomStateChangedEvent(
  room: RoomDocument,
  createdAt: Date,
): OutboxDocument {
  return {
    eventId: randomUUID(),
    eventType: 'room.state-changed',
    roomCode: room.code,
    stateVersion: room.stateVersion,
    createdAt,
    publishedAt: null,
    claimedBy: null,
    claimExpiresAt: null,
    publishAttempts: 0,
  };
}
