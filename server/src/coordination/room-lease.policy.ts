import type { Filter } from 'mongodb';
import type { RoomDocument } from '../rooms/room.document.js';
import type { RoomLeaseToken } from './room-lease.types.js';

export function leaseIsActive(
  leaseExpiresAt: Date | null,
  now: Date,
): leaseExpiresAt is Date {
  return leaseExpiresAt !== null && leaseExpiresAt.getTime() > now.getTime();
}

export function shouldPauseForTakeover(room: RoomDocument): boolean {
  const wasOwned = room.ownerInstanceId !== null || room.ownerEpoch > 0;
  return (
    wasOwned &&
    ['countdown', 'playing', 'settling'].includes(room.phase) &&
    room.currentRound !== null
  );
}

export function buildFencedRoomFilter(
  token: RoomLeaseToken,
  expectedStateVersion: number,
  now: Date,
): Filter<RoomDocument> {
  return {
    code: token.roomCode,
    stateVersion: expectedStateVersion,
    ownerInstanceId: token.ownerInstanceId,
    ownerEpoch: token.ownerEpoch,
    leaseExpiresAt: { $gt: now },
    closeAfter: null,
  };
}

export function leaseTokenMatchesRoom(
  room: RoomDocument,
  token: RoomLeaseToken,
  now: Date,
): boolean {
  return (
    room.code === token.roomCode &&
    room.ownerInstanceId === token.ownerInstanceId &&
    room.ownerEpoch === token.ownerEpoch &&
    leaseIsActive(room.leaseExpiresAt, now) &&
    room.closeAfter === null
  );
}
