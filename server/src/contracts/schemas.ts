import { z } from 'zod';

export const requestIdSchema = z.string().uuid();

export const songGuessConfigSchema = z.object({
  gameType: z.literal('song-guess'),
  totalRounds: z.number().int().min(5).max(50),
  answerTimeSeconds: z.number().int().min(10).max(120),
  startPercent: z.number().min(0).max(100),
  autoNextRound: z.boolean(),
  keepMusicFullTime: z.boolean(),
  progressiveThumbnailReveal: z.boolean(),
  comboStreakEnabled: z.boolean(),
});

export const createRoomSchema = z.object({
  requestId: requestIdSchema,
  name: z.string().trim().min(2).max(24),
  config: songGuessConfigSchema,
});

export const joinRoomSchema = z.object({
  requestId: requestIdSchema,
  code: z.string().trim().length(6),
  name: z.string().trim().min(2).max(24),
});

export const resumeRoomSchema = z.object({
  requestId: requestIdSchema,
  code: z.string().trim().length(6),
  participantId: z.string().min(1),
  token: z.string().min(24),
});

export const roomMutationSchema = z.object({
  requestId: requestIdSchema,
});

export const startSongGuessSchema = roomMutationSchema;
export const skipSongGuessSchema = roomMutationSchema;
export const nextSongGuessSchema = roomMutationSchema;
export const continueSongGuessSchema = roomMutationSchema;
export const rematchSongGuessSchema = roomMutationSchema;

export const answerSchema = roomMutationSchema.extend({
  roundId: z.string().min(1),
  roundRevision: z.number().int().nonnegative(),
  answer: z.string().trim().min(1).max(200),
});

export const kickSchema = roomMutationSchema.extend({
  participantId: z.string().min(1),
});

export const chatSendSchema = roomMutationSchema.and(
  z.union([
    z.object({ text: z.string().trim().min(1).max(300) }),
    z.object({ gifUrl: z.string().url().startsWith('https://') }),
  ]),
);

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
export type ResumeRoomInput = z.infer<typeof resumeRoomSchema>;
export type RoomMutationInput = z.infer<typeof roomMutationSchema>;
export type AnswerInput = z.infer<typeof answerSchema>;
export type ChatSendInput = z.infer<typeof chatSendSchema>;
