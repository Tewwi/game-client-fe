export type OutboxDocument = {
  eventId: string;
  eventType: 'room.state-changed';
  roomCode: string;
  stateVersion: number;
  createdAt: Date;
  publishedAt: Date | null;
  claimedBy?: string | null;
  claimExpiresAt?: Date | null;
  publishAttempts?: number;
};
