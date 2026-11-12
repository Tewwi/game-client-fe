import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { environment } from '../config/environment.js';
import { FencedWriteError } from './fenced-write.error.js';
import { LeaseUnavailableError } from './lease-unavailable.error.js';
import { RoomActorRegistry } from './room-actor.registry.js';
import { RoomLeaseRepository } from './room-lease.repository.js';
import { RoomNotFoundLeaseError } from './room-not-found-lease.error.js';
import type { LeaseAcquireResult, RoomLeaseToken } from './room-lease.types.js';
import { addMilliseconds, normalizeRoomCode } from './room-lease.utils.js';

export const LEASE_RENEW_INTERVAL_MS = 5_000;
export const LEASE_DURATION_MS = 15_000;
const RENEW_EARLY_MS = LEASE_RENEW_INTERVAL_MS;

@Injectable()
export class RoomLeaseService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RoomLeaseService.name);
  private readonly ownerInstanceId = `${environment().INSTANCE_ID}:${randomUUID()}`;
  private readonly tracked = new Map<string, RoomLeaseToken>();
  private renewTimer: NodeJS.Timeout | undefined;

  constructor(
    private readonly repository: RoomLeaseRepository,
    private readonly actors: RoomActorRegistry,
  ) {}

  onModuleInit(): void {
    this.renewTimer = setInterval(() => {
      void this.renewTrackedLeases();
    }, LEASE_RENEW_INTERVAL_MS);
    this.renewTimer.unref();
  }

  onApplicationShutdown(): void {
    if (this.renewTimer) clearInterval(this.renewTimer);
    this.renewTimer = undefined;
    this.tracked.clear();
  }

  ownerId(): string {
    return this.ownerInstanceId;
  }

  createInitialLease(roomCode: string, now = new Date()): RoomLeaseToken {
    return {
      roomCode: normalizeRoomCode(roomCode),
      ownerInstanceId: this.ownerInstanceId,
      ownerEpoch: 1,
      leaseExpiresAt: addMilliseconds(now, LEASE_DURATION_MS),
    };
  }

  trackCreatedLease(token: RoomLeaseToken): void {
    if (token.ownerInstanceId !== this.ownerInstanceId) {
      throw new Error('CANNOT_TRACK_FOREIGN_LEASE');
    }
    this.tracked.set(token.roomCode, token);
  }

  acquire(roomCode: string): Promise<LeaseAcquireResult> {
    return this.actors.execute(normalizeRoomCode(roomCode), () =>
      this.acquireInsideActor(roomCode),
    );
  }

  executeAsOwner<T>(
    roomCode: string,
    command: (token: RoomLeaseToken) => Promise<T>,
  ): Promise<T> {
    const code = normalizeRoomCode(roomCode);
    return this.actors.execute(code, async () => {
      const token = await this.getUsableLeaseInsideActor(code);
      try {
        return await command(token);
      } catch (error) {
        if (error instanceof FencedWriteError) this.tracked.delete(code);
        throw error;
      }
    });
  }

  private async getUsableLeaseInsideActor(
    roomCode: string,
  ): Promise<RoomLeaseToken> {
    const tracked = this.tracked.get(roomCode);
    const now = new Date();
    if (
      tracked &&
      tracked.leaseExpiresAt.getTime() - now.getTime() > RENEW_EARLY_MS
    ) {
      return tracked;
    }
    if (tracked) {
      const renewed = await this.repository.renew(
        tracked,
        now,
        addMilliseconds(now, LEASE_DURATION_MS),
      );
      if (renewed) {
        this.tracked.set(roomCode, renewed);
        return renewed;
      }
      this.tracked.delete(roomCode);
    }

    const acquired = await this.acquireInsideActor(roomCode);
    if (acquired.status === 'acquired') return acquired.token;
    if (acquired.status === 'room_not_found')
      throw new RoomNotFoundLeaseError();
    throw new LeaseUnavailableError(
      acquired.ownerInstanceId,
      acquired.leaseExpiresAt,
    );
  }

  private async acquireInsideActor(
    roomCode: string,
  ): Promise<LeaseAcquireResult> {
    const now = new Date();
    const result = await this.repository.acquire(
      normalizeRoomCode(roomCode),
      this.ownerInstanceId,
      now,
      addMilliseconds(now, LEASE_DURATION_MS),
    );
    if (result.status === 'acquired') {
      this.tracked.set(result.token.roomCode, result.token);
    }
    return result;
  }

  private async renewTrackedLeases(): Promise<void> {
    const entries = [...this.tracked.entries()];
    await Promise.allSettled(
      entries.map(([roomCode]) =>
        this.actors.execute(roomCode, async () => {
          const token = this.tracked.get(roomCode);
          if (!token) return;
          const now = new Date();
          const renewed = await this.repository.renew(
            token,
            now,
            addMilliseconds(now, LEASE_DURATION_MS),
          );
          if (renewed) {
            this.tracked.set(roomCode, renewed);
            return;
          }
          this.tracked.delete(roomCode);
          this.logger.warn(
            `Lost room lease code=${roomCode} epoch=${token.ownerEpoch}`,
          );
        }),
      ),
    );
  }
}
