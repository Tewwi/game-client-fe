import type { RoomDocument } from '../rooms/room.document.js';

export const AUTO_NEXT_ROUND_DELAY_MS = 5_000;

export type SongGuessTransition = {
  kind: 'activate' | 'settle' | 'reveal' | 'next';
  roomCode: string;
  roundId: string;
  revision: number;
  dueAt: Date;
};

export function nextSongGuessTransition(
  room: RoomDocument,
): SongGuessTransition | null {
  const round = room.currentRound;
  if (!round) return null;

  if (room.phase === 'countdown') {
    return transition(room, 'activate', round.startedAt);
  }
  if (room.phase === 'playing') {
    return transition(room, 'settle', round.deadlineAt);
  }
  if (room.phase === 'settling') {
    return transition(room, 'reveal', round.acceptanceDeadlineAt);
  }
  if (room.phase === 'roundReveal' && room.config.autoNextRound) {
    const revealedAt = room.reveal?.revealedAt ?? room.updatedAt;
    return transition(
      room,
      'next',
      new Date(revealedAt.getTime() + AUTO_NEXT_ROUND_DELAY_MS),
    );
  }
  return null;
}

function transition(
  room: RoomDocument,
  kind: SongGuessTransition['kind'],
  dueAt: Date,
): SongGuessTransition {
  const round = room.currentRound!;
  return {
    kind,
    roomCode: room.code,
    roundId: round.id,
    revision: round.revision,
    dueAt,
  };
}
