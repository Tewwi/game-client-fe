export const ROOM_PHASES = [
  'lobby',
  'countdown',
  'playing',
  'settling',
  'roundReveal',
  'finished',
  'paused',
] as const;

export type RoomPhase = (typeof ROOM_PHASES)[number];

export type Ack<T = unknown> =
  { ok: true; data: T } | { ok: false; error: string; retryable?: boolean };

export type SongGuessConfig = {
  gameType: 'song-guess';
  totalRounds: number;
  answerTimeSeconds: number;
  startPercent: number;
  autoNextRound: boolean;
  keepMusicFullTime: boolean;
  progressiveThumbnailReveal: boolean;
  comboStreakEnabled: boolean;
};

export type ParticipantSnapshot = {
  id: string;
  name: string;
  isHost: boolean;
  isOnline: boolean;
  score: number;
  correctAnswers: number;
  streak: number;
};

export type RoundSnapshot = {
  id: string;
  revision: number;
  roundNumber: number;
  totalRounds: number;
  mediaUrl: string;
  thumbnailUrl: string | null;
  startedAt: string;
  deadlineAt: string;
  acceptanceDeadlineAt: string;
  playbackElapsedMs: number;
  submittedCount: number;
  viewerAnswered: boolean;
};

export type RoomSnapshot = {
  code: string;
  phase: RoomPhase;
  config: SongGuessConfig;
  stateVersion: number;
  serverTime: string;
  viewer: { id: string; name: string; isHost: boolean } | null;
  participants: ParticipantSnapshot[];
  round: RoundSnapshot | null;
  reveal: Record<string, unknown> | null;
};

export type ChatMessage = {
  id: string;
  participantId: string;
  participantName: string;
  text: string;
  gif: string | null;
  sentAt: string;
};

export type PublicRoomSummary = {
  code: string;
  phase: RoomPhase;
  participantCount: number;
  onlineCount: number;
  hostName: string | null;
  createdAt: string;
  updatedAt: string;
};
