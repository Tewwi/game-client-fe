import { z } from 'zod';

export const commandEnvelopeSchema = z.object({
  correlationId: z.string().uuid(),
  commandType: z.string().min(1).max(100),
  roomCode: z.string().length(6),
  sourceInstanceId: z.string().min(1),
  replyStream: z.string().startsWith('sg:v1:command-responses:').max(300),
  payload: z.string().max(64 * 1_024),
  createdAt: z.string().datetime(),
  deadlineAt: z.string().datetime(),
});

export const commandResponseSchema = z.object({
  correlationId: z.string().uuid(),
  result: z.string(),
});
