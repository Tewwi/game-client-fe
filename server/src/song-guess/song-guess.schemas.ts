import { z } from 'zod';
import { answerSchema, roomMutationSchema } from '../contracts/schemas.js';

const routedCommandBaseSchema = z.object({
  roomCode: z.string().trim().length(6),
  participantId: z.string().min(1),
});

export const routedControlCommandSchema = routedCommandBaseSchema.extend({
  input: roomMutationSchema,
});

export const routedAnswerCommandSchema = routedCommandBaseSchema.extend({
  input: answerSchema,
  acceptedAt: z.iso.datetime(),
});
