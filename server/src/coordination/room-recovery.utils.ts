import type { RoomDocument, RoundDocument } from '../rooms/room.document.js';

export function checkpointRoundForTakeover(
  room: RoomDocument,
): RoundDocument | null {
  const round = room.currentRound;
  if (!round) return null;

  const segmentElapsedMs = Math.max(
    0,
    Math.min(
      room.checkpointAt.getTime() - round.startedAt.getTime(),
      room.config.answerTimeSeconds * 1_000 - round.playbackElapsedMs,
    ),
  );
  return {
    ...round,
    playbackElapsedMs: round.playbackElapsedMs + segmentElapsedMs,
  };
}
