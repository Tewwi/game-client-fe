import type { RoomSnapshot } from '../contracts/types.js';
import type { PresenceService } from './presence.service.js';

export async function withOnlinePresence(
  snapshot: RoomSnapshot,
  presence: PresenceService,
): Promise<RoomSnapshot> {
  const online = await presence.onlineParticipantIds(
    snapshot.code,
    snapshot.participants.map((participant) => participant.id),
  );

  return {
    ...snapshot,
    participants: snapshot.participants.map((participant) => ({
      ...participant,
      isOnline: online.has(participant.id),
    })),
  };
}
