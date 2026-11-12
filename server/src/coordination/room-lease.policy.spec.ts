import { describe, expect, it } from 'vitest';
import type { SongGuessConfig } from '../contracts/types.js';
import type { RoomDocument } from '../rooms/room.document.js';
import {
  buildFencedRoomFilter,
  leaseTokenMatchesRoom,
  shouldPauseForTakeover,
} from './room-lease.policy.js';
import type { RoomLeaseToken } from './room-lease.types.js';

const config: SongGuessConfig = {
  gameType: 'song-guess',
  totalRounds: 10,
  answerTimeSeconds: 30,
  startPercent: 20,
  autoNextRound: true,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
};

function createRoom(overrides: Partial<RoomDocument> = {}): RoomDocument {
  const now = new Date('2026-10-30T00:00:00.000Z');
  return {
    code: 'ABC123',
    phase: 'playing',
    config,
    participants: [],
    gameId: 'game-1',
    roundRevision: 0,
    roundNumber: 1,
    currentRound: createRound(now),
    reveal: null,
    history: [],
    queue: [],
    playedSongIds: [],
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date('2026-10-30T00:00:15.000Z'),
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 4,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
    ...overrides,
  };
}

describe('room lease fencing policy', () => {
  const oldOwnerToken: RoomLeaseToken = {
    roomCode: 'ABC123',
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date('2026-10-30T00:00:15.000Z'),
  };

  it('accepts the current owner while its lease is active', () => {
    expect(
      leaseTokenMatchesRoom(
        createRoom(),
        oldOwnerToken,
        new Date('2026-10-30T00:00:10.000Z'),
      ),
    ).toBe(true);
  });

  it('rejects the old owner after another instance increases the epoch', () => {
    const roomAfterTakeover = createRoom({
      phase: 'paused',
      pausedFromPhase: 'playing',
      ownerInstanceId: 'instance-b',
      ownerEpoch: 2,
      leaseExpiresAt: new Date('2026-10-30T00:00:30.000Z'),
      stateVersion: 5,
    });

    expect(
      leaseTokenMatchesRoom(
        roomAfterTakeover,
        oldOwnerToken,
        new Date('2026-10-30T00:00:20.000Z'),
      ),
    ).toBe(false);
    expect(shouldPauseForTakeover(roomAfterTakeover)).toBe(false);
  });

  it('rejects an owner whose lease has expired', () => {
    expect(
      leaseTokenMatchesRoom(
        createRoom(),
        oldOwnerToken,
        new Date('2026-10-30T00:00:15.001Z'),
      ),
    ).toBe(false);
  });

  it('does not pause a non-playing room during takeover', () => {
    expect(
      shouldPauseForTakeover(
        createRoom({ phase: 'lobby', currentRound: null }),
      ),
    ).toBe(false);
  });

  it('pauses an active round during takeover', () => {
    expect(shouldPauseForTakeover(createRoom())).toBe(true);
  });

  it('builds a write filter containing owner, epoch, version and expiry', () => {
    expect(
      buildFencedRoomFilter(
        oldOwnerToken,
        4,
        new Date('2026-10-30T00:00:10.000Z'),
      ),
    ).toEqual({
      code: 'ABC123',
      stateVersion: 4,
      ownerInstanceId: 'instance-a',
      ownerEpoch: 1,
      leaseExpiresAt: { $gt: new Date('2026-10-30T00:00:10.000Z') },
      closeAfter: null,
    });
  });
});

function createRound(now: Date) {
  return {
    id: 'round-1',
    revision: 1,
    roundNumber: 1,
    songId: 1,
    songName: 'Song',
    displayName: 'Song - Artist',
    videoUrl: 'https://video.test/song',
    resourceUrl: 'https://image.test/song.jpg',
    startedAt: now,
    deadlineAt: new Date(now.getTime() + 30_000),
    acceptanceDeadlineAt: new Date(now.getTime() + 31_000),
    playbackElapsedMs: 0,
    answers: [],
  };
}
