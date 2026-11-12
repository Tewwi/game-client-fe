import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { RoomLeaseService } from '../coordination/room-lease.service.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import type { OutboxDocument } from '../persistence/outbox.document.js';
import type { RoomDocument } from '../rooms/room.document.js';
import { RoomSnapshotPublisher } from './room-snapshot.publisher.js';

const OUTBOX_POLL_INTERVAL_MS = 250;
const OUTBOX_CLAIM_DURATION_MS = 10_000;
const MAX_EVENTS_PER_POLL = 50;

@Injectable()
export class OutboxPublisherService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(OutboxPublisherService.name);
  private readonly publisherId: string;
  private pollTimer: NodeJS.Timeout | undefined;
  private publishing = false;
  private stopping = false;

  constructor(
    private readonly mongo: MongoService,
    leases: RoomLeaseService,
    private readonly snapshots: RoomSnapshotPublisher,
  ) {
    this.publisherId = `outbox:${leases.ownerId()}`;
  }

  onModuleInit(): void {
    this.pollTimer = setInterval(() => {
      void this.publishPending();
    }, OUTBOX_POLL_INTERVAL_MS);
    this.pollTimer.unref();
    void this.publishPending();
  }

  onApplicationShutdown(): void {
    this.stopping = true;
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = undefined;
  }

  private async publishPending(): Promise<void> {
    if (
      this.publishing ||
      this.stopping ||
      !this.mongo.isReady() ||
      !this.snapshots.isReady()
    ) {
      return;
    }
    this.publishing = true;
    try {
      for (let count = 0; count < MAX_EVENTS_PER_POLL; count += 1) {
        const event = await this.claimNext();
        if (!event) break;
        const published = await this.publishEvent(event);
        if (!published) break;
      }
    } catch (error) {
      this.logger.error('Failed to publish outbox events', error);
    } finally {
      this.publishing = false;
    }
  }

  private claimNext(): Promise<OutboxDocument | null> {
    const now = new Date();
    return this.outbox().findOneAndUpdate(
      {
        publishedAt: null,
        $or: [
          { claimExpiresAt: null },
          { claimExpiresAt: { $exists: false } },
          { claimExpiresAt: { $lte: now } },
        ],
      },
      {
        $set: {
          claimedBy: this.publisherId,
          claimExpiresAt: new Date(now.getTime() + OUTBOX_CLAIM_DURATION_MS),
        },
        $inc: { publishAttempts: 1 },
      },
      { sort: { createdAt: 1 }, returnDocument: 'after' },
    );
  }

  private async publishEvent(event: OutboxDocument): Promise<boolean> {
    try {
      const room = await this.rooms().findOne({
        code: event.roomCode,
        closeAfter: null,
      });
      if (room && room.stateVersion < event.stateVersion) {
        throw new Error('OUTBOX_STATE_VERSION_AHEAD');
      }
      if (room) await this.snapshots.publish(room);
      await this.markPublished(event.eventId);
      return true;
    } catch (error) {
      await this.releaseClaim(event.eventId).catch(() => undefined);
      this.logger.error(
        `Failed to publish outbox event=${event.eventId} room=${event.roomCode}`,
        error,
      );
      return false;
    }
  }

  private async markPublished(eventId: string): Promise<void> {
    await this.outbox().updateOne(
      { eventId, publishedAt: null, claimedBy: this.publisherId },
      {
        $set: { publishedAt: new Date() },
        $unset: { claimedBy: '', claimExpiresAt: '' },
      },
    );
  }

  private async releaseClaim(eventId: string): Promise<void> {
    await this.outbox().updateOne(
      { eventId, publishedAt: null, claimedBy: this.publisherId },
      { $unset: { claimedBy: '', claimExpiresAt: '' } },
    );
  }

  private outbox() {
    return this.mongo.collection<OutboxDocument>(COLLECTIONS.outbox);
  }

  private rooms() {
    return this.mongo.collection<RoomDocument>(COLLECTIONS.rooms);
  }
}
