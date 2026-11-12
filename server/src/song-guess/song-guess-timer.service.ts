import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { leaseIsActive } from '../coordination/room-lease.policy.js';
import { RoomLeaseService } from '../coordination/room-lease.service.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import type { RoomDocument } from '../rooms/room.document.js';
import { SongGuessService } from './song-guess.service.js';
import {
  nextSongGuessTransition,
  type SongGuessTransition,
} from './song-guess-timer.utils.js';

const TIMER_SCAN_INTERVAL_MS = 1_000;
const MAX_TIMEOUT_MS = 2_147_483_647;

type ScheduledRoomTimer = {
  key: string;
  timeout: NodeJS.Timeout;
};

@Injectable()
export class SongGuessTimerService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(SongGuessTimerService.name);
  private readonly timers = new Map<string, ScheduledRoomTimer>();
  private scanTimer: NodeJS.Timeout | undefined;
  private reconciling = false;
  private stopping = false;

  constructor(
    private readonly mongo: MongoService,
    private readonly leases: RoomLeaseService,
    private readonly game: SongGuessService,
  ) {}

  onModuleInit(): void {
    this.scanTimer = setInterval(() => {
      void this.reconcileRooms();
    }, TIMER_SCAN_INTERVAL_MS);
    this.scanTimer.unref();
    void this.reconcileRooms();
  }

  onApplicationShutdown(): void {
    this.stopping = true;
    if (this.scanTimer) clearInterval(this.scanTimer);
    this.scanTimer = undefined;
    for (const timer of this.timers.values()) clearTimeout(timer.timeout);
    this.timers.clear();
  }

  private async reconcileRooms(): Promise<void> {
    if (this.reconciling || this.stopping || !this.mongo.isReady()) return;
    this.reconciling = true;
    try {
      const rooms = await this.rooms()
        .find({
          closeAfter: null,
          $or: [
            { phase: { $in: ['countdown', 'playing', 'settling'] } },
            { phase: 'roundReveal', 'config.autoNextRound': true },
          ],
        })
        .toArray();
      const candidates = new Set(rooms.map((room) => room.code));
      for (const room of rooms) await this.reconcileCandidate(room);
      for (const roomCode of this.timers.keys()) {
        if (!candidates.has(roomCode)) this.cancelTimer(roomCode);
      }
    } catch (error) {
      this.logger.error('Failed to reconcile song-guess timers', error);
    } finally {
      this.reconciling = false;
    }
  }

  private async reconcileCandidate(room: RoomDocument): Promise<void> {
    const now = new Date();
    if (
      room.ownerInstanceId === this.leases.ownerId() &&
      leaseIsActive(room.leaseExpiresAt, now)
    ) {
      this.schedule(room);
      return;
    }
    this.cancelTimer(room.code);
    if (leaseIsActive(room.leaseExpiresAt, now)) return;

    const acquired = await this.leases.acquire(room.code);
    if (acquired.status !== 'acquired') return;
    const refreshed = await this.rooms().findOne({
      code: room.code,
      closeAfter: null,
    });
    if (refreshed) this.schedule(refreshed);
  }

  private schedule(room: RoomDocument): void {
    const transition = nextSongGuessTransition(room);
    if (!transition) {
      this.cancelTimer(room.code);
      return;
    }
    const key = this.transitionKey(transition);
    if (this.timers.get(room.code)?.key === key) return;
    this.cancelTimer(room.code);

    const delay = Math.min(
      Math.max(0, transition.dueAt.getTime() - Date.now()),
      MAX_TIMEOUT_MS,
    );
    const timeout = setTimeout(() => {
      void this.handleWakeup(transition, key);
    }, delay);
    timeout.unref();
    this.timers.set(room.code, { key, timeout });
  }

  private async handleWakeup(
    transition: SongGuessTransition,
    key: string,
  ): Promise<void> {
    if (this.timers.get(transition.roomCode)?.key !== key || this.stopping) {
      return;
    }
    this.timers.delete(transition.roomCode);
    try {
      const result = await this.executeTransition(transition);
      if (!result.ok && result.error !== 'INVALID_PHASE') {
        this.logger.warn(
          `Timer transition failed room=${transition.roomCode} kind=${transition.kind} error=${result.error}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Timer transition crashed room=${transition.roomCode} kind=${transition.kind}`,
        error,
      );
    } finally {
      await this.reconcileRoom(transition.roomCode);
    }
  }

  private executeTransition(transition: SongGuessTransition) {
    const args = [
      transition.roomCode,
      transition.roundId,
      transition.revision,
    ] as const;
    switch (transition.kind) {
      case 'activate':
        return this.game.activateDueRound(...args);
      case 'settle':
        return this.game.settleDueRound(...args);
      case 'reveal':
        return this.game.revealDueRound(...args);
      case 'next':
        return this.game.advanceDueRound(...args);
    }
  }

  private async reconcileRoom(roomCode: string): Promise<void> {
    if (this.stopping || !this.mongo.isReady()) return;
    try {
      const room = await this.rooms().findOne({
        code: roomCode,
        closeAfter: null,
      });
      if (room) await this.reconcileCandidate(room);
      else this.cancelTimer(roomCode);
    } catch (error) {
      this.logger.error(`Failed to reconcile timer room=${roomCode}`, error);
    }
  }

  private transitionKey(transition: SongGuessTransition): string {
    return `${transition.kind}:${transition.roundId}:${transition.revision}:${transition.dueAt.getTime()}`;
  }

  private cancelTimer(roomCode: string): void {
    const timer = this.timers.get(roomCode);
    if (!timer) return;
    clearTimeout(timer.timeout);
    this.timers.delete(roomCode);
  }

  private rooms() {
    return this.mongo.collection<RoomDocument>(COLLECTIONS.rooms);
  }
}
