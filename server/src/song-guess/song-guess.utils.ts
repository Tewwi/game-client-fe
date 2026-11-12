import { randomUUID } from 'node:crypto';
import { selectSongQueue } from '../domain/catalog-selection.js';
import { ANSWER_GRACE_MS, scoreAnswer } from '../domain/scoring.js';
import type { Song } from '../domain/song.js';
import { toGuessSong } from '../domain/song.js';
import type {
  ParticipantDocument,
  RoomDocument,
  RoundDocument,
  RoundRevealDocument,
  SongSnapshotDocument,
} from '../rooms/room.document.js';
import { SongGuessCommandError } from './song-guess-command.error.js';
import type {
  MutationOutcome,
  SongGuessAnswerResult,
  SongGuessControlResult,
} from './song-guess.types.js';

export const ROUND_COUNTDOWN_MS = 3_000;

export function startGame(
  room: RoomDocument,
  participantId: string,
  songs: Song[],
  now: Date,
  expectedPhase: 'lobby' | 'finished',
): MutationOutcome<SongGuessControlResult> {
  assertHost(room, participantId);
  if (room.phase !== expectedPhase) throw commandError('INVALID_PHASE');

  let selected: Song[];
  try {
    selected = selectSongQueue(
      songs,
      new Set(room.playedSongIds),
      room.config.totalRounds,
      now,
    );
  } catch {
    throw commandError('CATALOG_TOO_SMALL');
  }

  room.gameId = randomUUID();
  room.roundNumber = 0;
  room.roundRevision = 0;
  room.currentRound = null;
  room.reveal = null;
  room.history = [];
  room.queue = selected.map(toSongSnapshot);
  resetScores(room.participants);

  return beginNextRound(room, now);
}

export function beginNextRound(
  room: RoomDocument,
  now: Date,
): MutationOutcome<SongGuessControlResult> {
  const song = room.queue.shift();
  if (!song || room.roundNumber >= room.config.totalRounds) {
    room.phase = 'finished';
    room.currentRound = null;
    return { data: controlResult(room, 1) };
  }

  room.roundNumber += 1;
  room.roundRevision += 1;
  room.currentRound = createRound(room, song, now);
  room.reveal = null;
  room.phase = 'countdown';
  room.pausedFromPhase = null;
  if (!room.playedSongIds.includes(song.id)) room.playedSongIds.push(song.id);

  return {
    data: controlResult(room, 1),
    playedSongId: song.id,
  };
}

export function activateRound(
  room: RoomDocument,
  roundId: string,
  revision: number,
  now: Date,
): MutationOutcome<SongGuessControlResult> {
  const round = requireRound(room, roundId, revision);
  if (room.phase !== 'countdown') throw commandError('INVALID_PHASE');
  if (now < round.startedAt) throw commandError('ROUND_NOT_STARTED');
  room.phase = 'playing';
  return { data: controlResult(room, 1) };
}

export function beginSettling(
  room: RoomDocument,
  roundId: string,
  revision: number,
  now: Date,
): MutationOutcome<SongGuessControlResult> {
  const round = requireRound(room, roundId, revision);
  if (room.phase !== 'playing') throw commandError('INVALID_PHASE');
  if (now < round.deadlineAt) throw commandError('ROUND_STILL_OPEN');
  room.phase = 'settling';
  return { data: controlResult(room, 1) };
}

export function submitAnswer(
  room: RoomDocument,
  participantId: string,
  roundId: string,
  revision: number,
  answer: string,
  acceptedAt: Date,
): MutationOutcome<SongGuessAnswerResult> {
  const participant = requireParticipant(room, participantId);
  const round = requireRound(room, roundId, revision);
  reconcileAnswerPhase(room, round, acceptedAt);
  if (room.phase !== 'playing' && room.phase !== 'settling') {
    throw commandError(
      room.phase === 'paused' ? 'ROUND_PAUSED' : 'INVALID_PHASE',
    );
  }
  if (acceptedAt > round.acceptanceDeadlineAt) throw commandError('TOO_LATE');
  if (round.answers.some((entry) => entry.participantId === participantId)) {
    throw commandError('ALREADY_ANSWERED');
  }

  const score = scoreAnswer({
    answer,
    song: toGuessSong(roundSong(round)),
    acceptedAt,
    deadlineAt: round.deadlineAt,
    answerTimeMs: room.config.answerTimeSeconds * 1_000,
    previousStreak: participant.streak,
    comboEnabled: room.config.comboStreakEnabled,
  });
  participant.score += score.points;
  participant.correctAnswers += score.correct ? 1 : 0;
  participant.streak = score.streak;
  round.answers.push({
    participantId,
    answer: answer.trim(),
    acceptedAt,
    correct: score.correct,
    points: score.points,
    matched: score.matched,
    total: score.total,
    streak: score.streak,
    comboApplied: score.comboApplied,
  });

  return { data: answerResult(score) };
}

function reconcileAnswerPhase(
  room: RoomDocument,
  round: RoundDocument,
  acceptedAt: Date,
): void {
  if (room.phase === 'countdown') {
    if (acceptedAt < round.startedAt) throw commandError('ROUND_NOT_STARTED');
    room.phase = 'playing';
  }
  if (room.phase === 'playing' && acceptedAt > round.deadlineAt) {
    room.phase = 'settling';
  }
}

export function revealCurrentRound(
  room: RoomDocument,
  now: Date,
  force = false,
): MutationOutcome<SongGuessControlResult> {
  const round = room.currentRound;
  if (!round) throw commandError('ROUND_NOT_STARTED');
  if (!['playing', 'settling', 'countdown'].includes(room.phase)) {
    throw commandError('INVALID_PHASE');
  }
  if (!force && now < round.acceptanceDeadlineAt) {
    throw commandError('ROUND_STILL_ACCEPTING');
  }

  resetMissedStreaks(room, round);
  const reveal = buildReveal(room, round, now);
  room.reveal = reveal;
  room.history.push(reveal);
  room.phase = 'roundReveal';

  return { data: controlResult(room, 1) };
}

export function continuePausedRound(
  room: RoomDocument,
  participantId: string,
  now: Date,
): MutationOutcome<SongGuessControlResult> {
  assertHost(room, participantId);
  if (room.phase !== 'paused') throw commandError('INVALID_PHASE');
  const round = room.currentRound;
  if (!round) throw commandError('ROUND_NOT_STARTED');

  room.roundRevision += 1;
  round.revision = room.roundRevision;
  round.startedAt = new Date(now.getTime() + ROUND_COUNTDOWN_MS);
  const remainingMs = Math.max(
    1_000,
    room.config.answerTimeSeconds * 1_000 - round.playbackElapsedMs,
  );
  round.deadlineAt = new Date(round.startedAt.getTime() + remainingMs);
  round.acceptanceDeadlineAt = new Date(
    round.deadlineAt.getTime() + ANSWER_GRACE_MS,
  );
  room.phase = 'countdown';
  room.pausedFromPhase = null;

  return { data: controlResult(room, 1) };
}

export function assertHost(room: RoomDocument, participantId: string): void {
  const participant = requireParticipant(room, participantId);
  if (!participant.isHost) throw commandError('HOST_ONLY');
}

export function controlResult(
  room: RoomDocument,
  pendingVersionIncrement = 0,
): SongGuessControlResult {
  return {
    phase: room.phase,
    stateVersion: room.stateVersion + pendingVersionIncrement,
    roundId: room.currentRound?.id ?? null,
    roundRevision: room.roundRevision,
  };
}

function createRound(
  room: RoomDocument,
  song: SongSnapshotDocument,
  now: Date,
): RoundDocument {
  const startedAt = new Date(now.getTime() + ROUND_COUNTDOWN_MS);
  const deadlineAt = new Date(
    startedAt.getTime() + room.config.answerTimeSeconds * 1_000,
  );
  return {
    id: randomUUID(),
    revision: room.roundRevision,
    roundNumber: room.roundNumber,
    songId: song.id,
    songName: song.songName,
    displayName: song.name,
    videoUrl: song.videoUrl,
    resourceUrl: song.resourceUrl,
    startedAt,
    deadlineAt,
    acceptanceDeadlineAt: new Date(deadlineAt.getTime() + ANSWER_GRACE_MS),
    playbackElapsedMs: 0,
    answers: [],
  };
}

function buildReveal(
  room: RoomDocument,
  round: RoundDocument,
  revealedAt: Date,
): RoundRevealDocument {
  const names = new Map(
    room.participants.map((participant) => [participant.id, participant.name]),
  );
  const results = round.answers
    .map((answer) => ({
      participantId: answer.participantId,
      participantName: names.get(answer.participantId) ?? 'Người chơi',
      answer: answer.answer,
      correct: answer.correct,
      points: answer.points,
      matched: answer.matched,
      total: answer.total,
      streak: answer.streak,
      comboApplied: answer.comboApplied,
    }))
    .sort((left, right) => right.points - left.points);
  return {
    roundId: round.id,
    roundNumber: round.roundNumber,
    revealedAt,
    songName: round.songName,
    displayName: round.displayName,
    resourceUrl: round.resourceUrl,
    results,
  };
}

function resetMissedStreaks(room: RoomDocument, round: RoundDocument): void {
  const correct = new Set(
    round.answers
      .filter((answer) => answer.correct)
      .map((answer) => answer.participantId),
  );
  for (const participant of room.participants) {
    if (!correct.has(participant.id)) participant.streak = 0;
  }
}

function resetScores(participants: ParticipantDocument[]): void {
  for (const participant of participants) {
    participant.score = 0;
    participant.correctAnswers = 0;
    participant.streak = 0;
  }
}

function requireRound(
  room: RoomDocument,
  roundId: string,
  revision: number,
): RoundDocument {
  const round = room.currentRound;
  if (!round) throw commandError('ROUND_NOT_STARTED');
  if (round.id !== roundId) throw commandError('ROUND_MISMATCH');
  if (round.revision !== revision)
    throw commandError('ROUND_REVISION_MISMATCH');
  return round;
}

function requireParticipant(
  room: RoomDocument,
  participantId: string,
): ParticipantDocument {
  const participant = room.participants.find(
    (entry) => entry.id === participantId,
  );
  if (!participant) throw commandError('NOT_IN_ROOM');
  return participant;
}

function toSongSnapshot(song: Song): SongSnapshotDocument {
  return {
    id: song.id,
    name: song.name,
    songName: song.songName ?? song.name,
    videoUrl: song.videoUrl,
    resourceUrl: song.resourceUrl,
  };
}

function roundSong(round: RoundDocument): Song {
  return {
    id: round.songId,
    name: round.displayName,
    songName: round.songName,
    videoUrl: round.videoUrl,
    resourceUrl: round.resourceUrl,
  };
}

function answerResult(
  score: ReturnType<typeof scoreAnswer>,
): SongGuessAnswerResult {
  return {
    correct: score.correct,
    points: score.points,
    matched: score.matched,
    total: score.total,
    streak: score.streak,
    comboApplied: score.comboApplied,
  };
}

function commandError(code: string): SongGuessCommandError {
  return new SongGuessCommandError(code);
}
