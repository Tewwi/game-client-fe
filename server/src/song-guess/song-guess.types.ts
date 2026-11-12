import type { AnswerInput, RoomMutationInput } from '../contracts/schemas.js';
import type { RoomPhase } from '../contracts/types.js';

export type SongGuessControlResult = {
  phase: RoomPhase;
  stateVersion: number;
  roundId: string | null;
  roundRevision: number;
};

export type SongGuessAnswerResult = {
  correct: boolean;
  points: number;
  matched: number;
  total: number;
  streak: number;
  comboApplied: boolean;
};

export type MutationOutcome<T> = {
  data: T;
  playedSongId?: number;
};

export type RoutedControlCommand = {
  roomCode: string;
  participantId: string;
  input: RoomMutationInput;
};

export type RoutedAnswerCommand = {
  roomCode: string;
  participantId: string;
  input: AnswerInput;
  acceptedAt: string;
};
