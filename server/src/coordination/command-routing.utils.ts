import type { Ack } from '../contracts/types.js';
import type { RoutedCommandEnvelope } from './command-routing.types.js';

export function serializeEnvelope(
  envelope: RoutedCommandEnvelope,
): Record<string, string> {
  return {
    correlationId: envelope.correlationId,
    commandType: envelope.commandType,
    roomCode: envelope.roomCode,
    sourceInstanceId: envelope.sourceInstanceId,
    replyStream: envelope.replyStream,
    payload: JSON.stringify(envelope.payload),
    createdAt: envelope.createdAt,
    deadlineAt: envelope.deadlineAt,
  };
}

export function commandStream(ownerInstanceId: string): string {
  return `sg:v1:commands:${ownerInstanceId}`;
}

export function responseStream(instanceId: string): string {
  return `sg:v1:command-responses:${instanceId}`;
}

export function serviceUnavailable<T = never>(): Ack<T> {
  return { ok: false, error: 'SERVICE_UNAVAILABLE', retryable: true };
}

export function messageFields(value: unknown): Record<string, string> {
  if (value instanceof Map) {
    return Object.fromEntries(
      [...value.entries()].map(([key, entry]) => [
        redisValueToString(key),
        redisValueToString(entry),
      ]),
    );
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        redisValueToString(entry),
      ]),
    );
  }
  return {};
}

export function redisValueToString(value: unknown): string {
  return Buffer.isBuffer(value) ? value.toString('utf8') : String(value);
}

export function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}
