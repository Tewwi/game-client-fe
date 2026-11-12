import type { PublicRoomSummary, RoomSnapshot } from '../contracts/types.js';
import type { RoomDocument } from './room.document.js';

export function toSnapshot(
  room: RoomDocument,
  participantId: string | null,
  onlineParticipantIds: ReadonlySet<string> = new Set(),
): RoomSnapshot {
  const viewer = participantId
    ? (room.participants.find(
        (participant) => participant.id === participantId,
      ) ?? null)
    : null;
  const round = room.currentRound;
  return {
    code: room.code,
    phase: room.phase,
    config: room.config,
    stateVersion: room.stateVersion,
    serverTime: new Date().toISOString(),
    viewer: viewer
      ? { id: viewer.id, name: viewer.name, isHost: viewer.isHost }
      : null,
    participants: room.participants.map((participant) => ({
      id: participant.id,
      name: participant.name,
      isHost: participant.isHost,
      isOnline: onlineParticipantIds.has(participant.id),
      score: participant.score,
      correctAnswers: participant.correctAnswers,
      streak: participant.streak,
    })),
    round: round
      ? {
          id: round.id,
          revision: round.revision,
          roundNumber: round.roundNumber,
          totalRounds: room.config.totalRounds,
          mediaUrl: round.videoUrl,
          thumbnailUrl:
            room.phase === 'roundReveal' || room.phase === 'finished'
              ? round.resourceUrl
              : room.config.progressiveThumbnailReveal
                ? round.resourceUrl
                : null,
          startedAt: round.startedAt.toISOString(),
          deadlineAt: round.deadlineAt.toISOString(),
          acceptanceDeadlineAt: round.acceptanceDeadlineAt.toISOString(),
          playbackElapsedMs: round.playbackElapsedMs,
          submittedCount: round.answers.length,
          viewerAnswered: round.answers.some(
            (answer) => answer.participantId === participantId,
          ),
        }
      : null,
    reveal:
      room.phase === 'roundReveal' || room.phase === 'finished'
        ? toViewerReveal(room, participantId)
        : null,
  };
}

function toViewerReveal(room: RoomDocument, participantId: string | null) {
  const reveal = room.reveal;
  if (!reveal) return null;
  const viewerAnswer = participantId
    ? (reveal.results.find(
        (result) => result.participantId === participantId,
      ) ?? null)
    : null;
  const viewer = participantId
    ? (room.participants.find(
        (participant) => participant.id === participantId,
      ) ?? null)
    : null;

  return {
    ...reveal,
    revealedAt: (reveal.revealedAt ?? room.updatedAt).toISOString(),
    viewerPoints: viewerAnswer?.points ?? 0,
    viewerCorrect: viewerAnswer?.correct ?? false,
    viewerStreak: viewer?.streak ?? 0,
  };
}

export function toPublicSummary(room: RoomDocument): PublicRoomSummary {
  return {
    code: room.code,
    phase: room.phase,
    participantCount: room.participants.length,
    onlineCount: 0,
    hostName:
      room.participants.find((participant) => participant.isHost)?.name ?? null,
    createdAt: room.createdAt.toISOString(),
    updatedAt: room.updatedAt.toISOString(),
  };
}
