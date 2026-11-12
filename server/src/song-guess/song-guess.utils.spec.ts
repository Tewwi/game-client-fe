import { describe, expect, it } from 'vitest';
import type { SongGuessConfig } from '../contracts/types.js';
import type { Song } from '../domain/song.js';
import type { RoomDocument } from '../rooms/room.document.js';
import { SongGuessCommandError } from './song-guess-command.error.js';
import {
  activateRound,
  beginSettling,
  continuePausedRound,
  revealCurrentRound,
  startGame,
  submitAnswer,
} from './song-guess.utils.js';

const now = new Date('2026-10-30T00:00:00.000Z');

describe('song guess state transitions', () => {
  it('starts with a durable countdown and frozen catalog queue', () => {
    const room = createRoom();
    const result = startGame(room, 'host', createSongs(), now, 'lobby');

    expect(result.playedSongId).toBe(room.currentRound?.songId);
    expect(room).toMatchObject({
      phase: 'countdown',
      roundNumber: 1,
      roundRevision: 1,
    });
    expect(room.currentRound?.startedAt).toEqual(
      new Date('2026-10-30T00:00:03.000Z'),
    );
    expect(room.queue).toHaveLength(4);
  });

  it('scores one answer once and reveals viewer-independent results', () => {
    const room = createRoom();
    startGame(room, 'host', createSongs(), now, 'lobby');
    const round = room.currentRound!;
    activateRound(room, round.id, round.revision, round.startedAt);

    const answer = submitAnswer(
      room,
      'host',
      round.id,
      round.revision,
      round.songName,
      new Date(round.startedAt.getTime() + 5_000),
    );
    expect(answer.data).toMatchObject({ correct: true, streak: 1 });
    expect(() =>
      submitAnswer(
        room,
        'host',
        round.id,
        round.revision,
        round.songName,
        new Date(round.startedAt.getTime() + 6_000),
      ),
    ).toThrowError(expect.objectContaining({ code: 'ALREADY_ANSWERED' }));

    beginSettling(room, round.id, round.revision, round.deadlineAt);
    revealCurrentRound(room, round.acceptanceDeadlineAt);
    expect(room.phase).toBe('roundReveal');
    expect(room.reveal?.results[0]).toMatchObject({
      participantId: 'host',
      correct: true,
    });
  });

  it('uses persisted deadlines when the countdown wake-up is late', () => {
    const room = createRoom();
    startGame(room, 'host', createSongs(), now, 'lobby');
    const round = room.currentRound!;

    const answer = submitAnswer(
      room,
      'host',
      round.id,
      round.revision,
      round.songName,
      new Date(round.startedAt.getTime() + 1_000),
    );
    expect(answer.data.correct).toBe(true);
    expect(room.phase).toBe('playing');
  });
});

describe('song guess recovery and authorization', () => {
  it('continues a paused round with a new revision and existing answers', () => {
    const room = createRoom();
    startGame(room, 'host', createSongs(), now, 'lobby');
    const round = room.currentRound!;
    room.phase = 'paused';
    room.pausedFromPhase = 'playing';
    round.answers.push({
      participantId: 'host',
      answer: round.songName,
      acceptedAt: now,
      correct: true,
      points: 1_600,
      matched: 1,
      total: 1,
      streak: 1,
      comboApplied: false,
    });

    continuePausedRound(room, 'host', new Date('2026-10-30T00:01:00.000Z'));
    expect(room).toMatchObject({ phase: 'countdown', roundRevision: 2 });
    expect(room.currentRound?.revision).toBe(2);
    expect(room.currentRound?.answers).toHaveLength(1);
  });

  it('rejects non-host game start', () => {
    const room = createRoom();
    room.participants[0].isHost = false;
    expect(() => startGame(room, 'host', createSongs(), now, 'lobby')).toThrow(
      SongGuessCommandError,
    );
  });
});

const config: SongGuessConfig = {
  gameType: 'song-guess',
  totalRounds: 5,
  answerTimeSeconds: 30,
  startPercent: 20,
  autoNextRound: false,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
};

function createRoom(): RoomDocument {
  return {
    code: 'ABC123',
    phase: 'lobby',
    config,
    participants: [
      {
        id: 'host',
        name: 'Host',
        normalizedName: 'host',
        tokenHash: 'hash',
        isHost: true,
        joinedAt: now,
        score: 0,
        correctAnswers: 0,
        streak: 0,
      },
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
    leaseExpiresAt: new Date('2026-10-30T00:10:00.000Z'),
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 1,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
  };
}

function createSongs(): Song[] {
  return Array.from({ length: 5 }, (_, index) => ({
    id: index + 1,
    name: `Song ${index + 1} - Artist`,
    songName: `Song ${index + 1}`,
    videoUrl: `https://youtube.test/${index + 1}`,
    resourceUrl: `https://image.test/${index + 1}.jpg`,
    playCount: index,
    create_at: '2026-10-01T00:00:00.000Z',
  }));
}
