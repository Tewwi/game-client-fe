import { createHash, randomBytes } from 'node:crypto';
import { MongoServerError } from 'mongodb';

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function createRoomCode(): string {
  return Array.from(
    { length: 6 },
    () => ROOM_CODE_CHARS[randomBytes(1)[0] % ROOM_CODE_CHARS.length],
  ).join('');
}

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

export function normalizeParticipantName(value: string): string {
  return value.trim().toLocaleLowerCase('vi').replace(/\s+/g, ' ');
}

export function hashCommandPayload(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('base64url');
}

export function isDuplicateKeyError(error: unknown): boolean {
  return error instanceof MongoServerError && error.code === 11000;
}
