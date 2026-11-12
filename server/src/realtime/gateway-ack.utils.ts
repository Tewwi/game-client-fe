import type { Ack } from '../contracts/types.js';

export function invalidPayload(): Ack<never> {
  return { ok: false, error: 'INVALID_PAYLOAD', retryable: false };
}

export function notInRoom(): Ack<never> {
  return { ok: false, error: 'NOT_IN_ROOM' };
}
