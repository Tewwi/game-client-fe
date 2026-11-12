import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  type ClientSession,
  type Collection,
  type Document,
  MongoClient,
  type TransactionOptions,
} from 'mongodb';
import { environment } from '../config/environment.js';
import { COLLECTIONS } from './collections.js';

const TRANSACTION_OPTIONS: TransactionOptions = {
  readConcern: { level: 'snapshot' },
  writeConcern: { w: 'majority' },
  readPreference: 'primary',
};

@Injectable()
export class MongoService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(MongoService.name);
  private client: MongoClient | undefined;
  private connected = false;

  async onModuleInit(): Promise<void> {
    const config = environment();
    if (!config.MONGODB_URI) {
      this.logger.warn('MONGODB_URI is not configured; readiness will fail');
      return;
    }

    try {
      this.client = new MongoClient(config.MONGODB_URI, {
        appName: `uwu-song-guess-${config.INSTANCE_ID}`,
        serverSelectionTimeoutMS: 5_000,
      });
      await this.client.connect();
      await this.client.db(config.MONGODB_DATABASE).command({ ping: 1 });
      await this.ensureIndexes();
      this.connected = true;
    } catch (error) {
      this.logger.error('MongoDB connection failed', error);
      await this.client?.close().catch(() => undefined);
      this.client = undefined;
    }
  }

  isReady(): boolean {
    return this.connected;
  }

  collection<T extends Document>(name: string): Collection<T> {
    if (!this.client || !this.connected) {
      throw new ServiceUnavailableException('MONGODB_UNAVAILABLE');
    }
    return this.client.db(environment().MONGODB_DATABASE).collection<T>(name);
  }

  async transaction<T>(
    work: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    if (!this.client || !this.connected) {
      throw new ServiceUnavailableException('MONGODB_UNAVAILABLE');
    }
    return this.client.withSession((session) =>
      session.withTransaction(() => work(session), TRANSACTION_OPTIONS),
    );
  }

  async ping(): Promise<boolean> {
    if (!this.client) return false;
    try {
      await this.client.db(environment().MONGODB_DATABASE).command({ ping: 1 });
      this.connected = true;
      return true;
    } catch {
      this.connected = false;
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    this.connected = false;
    await this.client?.close();
  }

  private async ensureIndexes(): Promise<void> {
    if (!this.client) return;
    const database = this.client.db(environment().MONGODB_DATABASE);
    await Promise.all([
      database
        .collection(COLLECTIONS.rooms)
        .createIndex({ code: 1 }, { unique: true, name: 'room_code_unique' }),
      database
        .collection(COLLECTIONS.rooms)
        .createIndex(
          { closeAfter: 1 },
          { expireAfterSeconds: 0, name: 'room_ttl' },
        ),
      database
        .collection(COLLECTIONS.rooms)
        .createIndex(
          { phase: 1, closeAfter: 1, 'config.autoNextRound': 1 },
          { name: 'room_timer_recovery' },
        ),
      database
        .collection(COLLECTIONS.receipts)
        .createIndex(
          { scope: 1, requestId: 1 },
          { unique: true, name: 'receipt_idempotency_unique' },
        ),
      database
        .collection(COLLECTIONS.receipts)
        .createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0, name: 'receipt_ttl' },
        ),
      database
        .collection(COLLECTIONS.outbox)
        .createIndex(
          { eventId: 1 },
          { unique: true, name: 'outbox_event_unique' },
        ),
      database
        .collection(COLLECTIONS.outbox)
        .createIndex(
          { publishedAt: 1, createdAt: 1 },
          { name: 'outbox_pending' },
        ),
      database
        .collection(COLLECTIONS.outbox)
        .createIndex(
          { publishedAt: 1, claimExpiresAt: 1, createdAt: 1 },
          { name: 'outbox_claimable' },
        ),
      database
        .collection(COLLECTIONS.outbox)
        .createIndex(
          { publishedAt: 1 },
          { expireAfterSeconds: 86_400, name: 'outbox_published_ttl' },
        ),
      database
        .collection(COLLECTIONS.chatMessages)
        .createIndex(
          { roomCode: 1, sentAt: -1 },
          { name: 'chat_room_history' },
        ),
      database
        .collection(COLLECTIONS.chatMessages)
        .createIndex(
          { expiresAt: 1 },
          { expireAfterSeconds: 0, name: 'chat_ttl' },
        ),
      database
        .collection(COLLECTIONS.chatMessages)
        .createIndex(
          { roomCode: 1, participantId: 1, requestId: 1 },
          { unique: true, name: 'chat_idempotency_unique' },
        ),
    ]);
  }
}
