import type { Ack } from '../contracts/types.js';

export type RoutedCommandEnvelope = {
  correlationId: string;
  commandType: string;
  roomCode: string;
  sourceInstanceId: string;
  replyStream: string;
  payload: unknown;
  createdAt: string;
  deadlineAt: string;
};

export type RoutedCommandResponse = {
  correlationId: string;
  result: Ack<unknown>;
};

export type RoutedCommandHandler = (payload: unknown) => Promise<Ack<unknown>>;

export type PendingCommand = {
  resolve: (result: Ack<unknown>) => void;
  timer: NodeJS.Timeout;
};
