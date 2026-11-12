import type { RoomDocument } from '../rooms/room.document.js';
import type { RoomLeaseToken } from './room-lease.types.js';

export function addMilliseconds(value: Date, milliseconds: number): Date {
  return new Date(value.getTime() + milliseconds);
}

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

export function toRoomLeaseToken(room: RoomDocument): RoomLeaseToken {
  if (!room.ownerInstanceId || !room.leaseExpiresAt) {
    throw new Error('ROOM_LEASE_INVARIANT_VIOLATION');
  }
  return {
    roomCode: room.code,
    ownerInstanceId: room.ownerInstanceId,
    ownerEpoch: room.ownerEpoch,
    leaseExpiresAt: room.leaseExpiresAt,
  };
}
