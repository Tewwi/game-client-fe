import type { Server } from 'socket.io';
import { describe, expect, it, vi } from 'vitest';
import type { RoomDocument } from '../rooms/room.document.js';
import type { PresenceService } from './presence.service.js';
import { RoomSnapshotPublisher } from './room-snapshot.publisher.js';

describe('RoomSnapshotPublisher', () => {
  it('emits a viewer-specific snapshot to each room socket', async () => {
    const hostSocket = { data: { participantId: 'host' }, emit: vi.fn() };
    const guestSocket = { data: { participantId: 'guest' }, emit: vi.fn() };
    const server = {
      in: () => ({ fetchSockets: async () => [hostSocket, guestSocket] }),
    } as unknown as Server;
    const presence = {
      onlineParticipantIds: async () => new Set(['host']),
    } as unknown as PresenceService;
    const publisher = new RoomSnapshotPublisher(presence);
    publisher.bind(server);

    await publisher.publish(createRoom());

    expect(hostSocket.emit).toHaveBeenCalledWith(
      'room:snapshot',
      expect.objectContaining({
        viewer: expect.objectContaining({ id: 'host' }),
        participants: [
          expect.objectContaining({ id: 'host', isOnline: true }),
          expect.objectContaining({ id: 'guest', isOnline: false }),
        ],
      }),
    );
    expect(guestSocket.emit).toHaveBeenCalledWith(
      'room:snapshot',
      expect.objectContaining({
        viewer: expect.objectContaining({ id: 'guest' }),
      }),
    );
  });
});

function createRoom(): RoomDocument {
  const now = new Date('2026-10-30T00:00:00.000Z');
  return {
    code: 'ABC123',
    phase: 'lobby',
    config: {
      gameType: 'song-guess',
      totalRounds: 5,
      answerTimeSeconds: 30,
      startPercent: 20,
      autoNextRound: true,
      keepMusicFullTime: false,
      progressiveThumbnailReveal: true,
      comboStreakEnabled: true,
    },
    participants: [
      participant('host', 'Host', true, now),
      participant('guest', 'Guest', false, now),
    ],
    gameId: null,
    roundRevision: 0,
    roundNumber: 0,
    currentRound: null,
    reveal: null,
    history: [],
    queue: [],
    playedSongIds: [],
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date(now.getTime() + 60_000),
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 1,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
  };
}

function participant(
  id: string,
  name: string,
  isHost: boolean,
  joinedAt: Date,
) {
  return {
    id,
    name,
    normalizedName: name.toLowerCase(),
    tokenHash: 'hash',
    isHost,
    joinedAt,
    score: 0,
    correctAnswers: 0,
    streak: 0,
  };
}
