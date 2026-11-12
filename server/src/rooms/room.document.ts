import type { SongGuessConfig, RoomPhase } from '../contracts/types.js';

export type ParticipantDocument = {
  id: string;
  name: string;
  normalizedName: string;
  tokenHash: string;
  isHost: boolean;
  joinedAt: Date;
  score: number;
  correctAnswers: number;
  streak: number;
};

export type RoundDocument = {
  id: string;
  revision: number;
  roundNumber: number;
  songId: number;
  songName: string;
  displayName: string;
  videoUrl: string;
  resourceUrl: string;
  startedAt: Date;
  deadlineAt: Date;
  acceptanceDeadlineAt: Date;
  playbackElapsedMs: number;
  answers: Array<{
    participantId: string;
    answer: string;
    acceptedAt: Date;
    correct: boolean;
    points: number;
    matched: number;
    total: number;
    streak: number;
    comboApplied: boolean;
  }>;
};

export type SongSnapshotDocument = {
  id: number;
  name: string;
  songName: string;
  videoUrl: string;
  resourceUrl: string;
};

export type RoundRevealDocument = {
  roundId: string;
  roundNumber: number;
  revealedAt?: Date;
  songName: string;
  displayName: string;
  resourceUrl: string;
  results: Array<{
    participantId: string;
    participantName: string;
    answer: string;
    correct: boolean;
    points: number;
    matched: number;
    total: number;
    streak: number;
    comboApplied: boolean;
  }>;
};

export type RoomDocument = {
  code: string;
  phase: RoomPhase;
  config: SongGuessConfig;
  participants: ParticipantDocument[];
  gameId: string | null;
  roundRevision: number;
  roundNumber: number;
  currentRound: RoundDocument | null;
  reveal: RoundRevealDocument | null;
  history: RoundRevealDocument[];
  queue: SongSnapshotDocument[];
  playedSongIds: number[];
  ownerInstanceId: string | null;
  ownerEpoch: number;
  leaseExpiresAt: Date | null;
  pausedFromPhase: RoomPhase | null;
  checkpointAt: Date;
  stateVersion: number;
  createdAt: Date;
  updatedAt: Date;
  closeAfter: Date | null;
};

export type ReceiptDocument = {
  scope: string;
  requestId: string;
  payloadHash: string;
  encryptedResult: { iv: string; tag: string; ciphertext: string };
  createdAt: Date;
  expiresAt: Date;
};
