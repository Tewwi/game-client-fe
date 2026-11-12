import { describe, expect, it } from 'vitest';
import type { SongGuessConfig } from '../contracts/types.js';
import type { RoomDocument, RoundDocument } from '../rooms/room.document.js';
import {
  AUTO_NEXT_ROUND_DELAY_MS,
  nextSongGuessTransition,
} from './song-guess-timer.utils.js';

const now = new Date('2026-10-30T00:00:00.000Z');

describe('song guess timer schedule', () => {
  it.each([
    ['countdown', 'activate', 'startedAt'],
    ['playing', 'settle', 'deadlineAt'],
    ['settling', 'reveal', 'acceptanceDeadlineAt'],
  ] as const)(
    'maps phase %s to %s at the persisted %s',
    (phase, kind, deadlineField) => {
      const room = createRoom();
      room.phase = phase;

      expect(nextSongGuessTransition(room)).toMatchObject({
        kind,
        dueAt: room.currentRound![deadlineField],
        roundId: room.currentRound!.id,
        revision: room.currentRound!.revision,
      });
    },
  );

  it('uses the persisted reveal time for automatic next round', () => {
    const room = createRoom();
    room.phase = 'roundReveal';
    room.reveal = {
      roundId: 'round-1',
      roundNumber: 1,
      revealedAt: now,
      songName: 'Song',
      displayName: 'Song - Artist',
      resourceUrl: 'https://image.test/song.jpg',
      results: [],
    };

    expect(nextSongGuessTransition(room)).toMatchObject({
      kind: 'next',
      dueAt: new Date(now.getTime() + AUTO_NEXT_ROUND_DELAY_MS),
    });
  });

  it('does not schedule round reveal when auto-next is disabled', () => {
    const room = createRoom();
    room.phase = 'roundReveal';
    room.config.autoNextRound = false;
    expect(nextSongGuessTransition(room)).toBeNull();
  });
});

function createRoom(): RoomDocument {
  return {
    code: 'ABC123',
    phase: 'countdown',
    config: createConfig(),
    participants: [],
    gameId: 'game-1',
    roundRevision: 1,
    roundNumber: 1,
    currentRound: createRound(),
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

function createRound(): RoundDocument {
  return {
    id: 'round-1',
    revision: 1,
    roundNumber: 1,
    songId: 1,
    songName: 'Song',
    displayName: 'Song - Artist',
    videoUrl: 'https://video.test/song',
    resourceUrl: 'https://image.test/song.jpg',
    startedAt: new Date(now.getTime() + 3_000),
    deadlineAt: new Date(now.getTime() + 33_000),
    acceptanceDeadlineAt: new Date(now.getTime() + 34_000),
    playbackElapsedMs: 0,
    answers: [],
  };
}

function createConfig(): SongGuessConfig {
  return {
    gameType: 'song-guess',
    totalRounds: 5,
    answerTimeSeconds: 30,
    startPercent: 20,
    autoNextRound: true,
    keepMusicFullTime: false,
    progressiveThumbnailReveal: true,
    comboStreakEnabled: true,
  };
}
