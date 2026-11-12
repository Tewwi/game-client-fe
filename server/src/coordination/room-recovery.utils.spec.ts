import { describe, expect, it } from 'vitest';
import type { RoomDocument } from '../rooms/room.document.js';
import { checkpointRoundForTakeover } from './room-recovery.utils.js';

describe('room recovery checkpoint', () => {
  it('adds only playback persisted by the last lease checkpoint', () => {
    const startedAt = new Date('2026-10-30T00:00:10.000Z');
    const room = createRoom(startedAt);
    room.checkpointAt = new Date('2026-10-30T00:00:20.000Z');

    expect(checkpointRoundForTakeover(room)?.playbackElapsedMs).toBe(15_000);
  });

  it('does not count countdown time before playback starts', () => {
    const startedAt = new Date('2026-10-30T00:00:10.000Z');
    const room = createRoom(startedAt);
    room.checkpointAt = new Date('2026-10-30T00:00:05.000Z');

    expect(checkpointRoundForTakeover(room)?.playbackElapsedMs).toBe(5_000);
  });
});

function createRoom(startedAt: Date): RoomDocument {
  const now = new Date('2026-10-30T00:00:00.000Z');
  return {
    code: 'ABC123',
    phase: 'playing',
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
    participants: [],
    gameId: 'game-1',
    roundRevision: 2,
    roundNumber: 2,
    currentRound: {
      id: 'round-2',
      revision: 2,
      roundNumber: 2,
      songId: 1,
      songName: 'Song',
      displayName: 'Song - Artist',
      videoUrl: 'https://video.test/song',
      resourceUrl: 'https://image.test/song.jpg',
      startedAt,
      deadlineAt: new Date(startedAt.getTime() + 25_000),
      acceptanceDeadlineAt: new Date(startedAt.getTime() + 26_000),
      playbackElapsedMs: 5_000,
      answers: [],
    },
    reveal: null,
    history: [],
    queue: [],
    playedSongIds: [],
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date(now.getTime() + 15_000),
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 1,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
  };
}
