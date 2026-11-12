import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import type { Ack, RoomSnapshot } from '../../src/contracts/types.js';

export type ClusterClient = Socket;

export function requestId(): string {
  return randomUUID();
}

export function connectClient(url: string): Promise<ClusterClient> {
  return new Promise((resolve, reject) => {
    const socket = io(url, {
      path: '/socket.io',
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      timeout: 10_000,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', (error) => {
      socket.disconnect();
      reject(error);
    });
  });
}

export async function command<T>(
  socket: ClusterClient,
  event: string,
  payload?: unknown,
  timeoutMs = 12_000,
): Promise<Ack<T>> {
  return new Promise((resolve, reject) => {
    socket
      .timeout(timeoutMs)
      .emit(event, payload, (error: Error | null, result: Ack<T>) => {
        if (error) reject(error);
        else resolve(result);
      });
  });
}

export async function sync(socket: ClusterClient): Promise<RoomSnapshot> {
  const result = await command<RoomSnapshot>(socket, 'room:sync');
  if (!result.ok) throw new Error(`SYNC_FAILED: ${result.error}`);
  return result.data;
}

export function requireSuccess<T>(result: Ack<T>): T {
  if (!result.ok) throw new Error(`COMMAND_FAILED: ${result.error}`);
  return result.data;
}
