import { randomUUID } from 'node:crypto';
import {
  type ClientSession,
  type Db,
  type Document,
  MongoClient,
} from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoomLeaseRepository } from '../src/coordination/room-lease.repository.js';
import type { RoomLeaseService } from '../src/coordination/room-lease.service.js';
import type { RoomLeaseToken } from '../src/coordination/room-lease.types.js';
import type { SongGuessConfig } from '../src/contracts/types.js';
import { COLLECTIONS } from '../src/persistence/collections.js';
import type { MongoService } from '../src/persistence/mongo.service.js';
import type { RoomDocument } from '../src/rooms/room.document.js';
import { CredentialService } from '../src/security/credential.service.js';
import { SongGuessService } from '../src/song-guess/song-guess.service.js';

const uri = process.env.TEST_MONGODB_URI;
const describeWithMongo = uri ? describe : describe.skip;

describeWithMongo('SongGuessService transaction integration', () => {
  let client: MongoClient;
  let database: Db;
  let service: SongGuessService;

  beforeAll(async () => {
    client = new MongoClient(uri!);
    await client.connect();
    database = client.db(
      `uwu_game_transaction_${randomUUID().replaceAll('-', '')}`,
    );
    await database
      .collection(COLLECTIONS.receipts)
      .createIndex({ scope: 1, requestId: 1 }, { unique: true });

    const mongo = createMongoService(client, database);
    const leaseToken = createLeaseToken();
    const leases = {
      executeAsOwner: async <T>(
        _roomCode: string,
        command: (token: RoomLeaseToken) => Promise<T>,
      ) => command(leaseToken),
    } as RoomLeaseService;
    service = new SongGuessService(
      mongo,
      new CredentialService(),
      leases,
      new RoomLeaseRepository(mongo),
    );

    await database.collection(COLLECTIONS.rooms).insertOne(createRoom());
    await database.collection(COLLECTIONS.songs).insertMany(createSongs());
  });

  afterAll(async () => {
    if (!client) return;
    await database.dropDatabase().catch(() => undefined);
    await client.close();
  });

  it('commits room, receipt, outbox and playCount exactly once', async () => {
    const input = { requestId: randomUUID() };
    const first = await service.start('ABC123', 'host', input);
    expect(first).toMatchObject({
      ok: true,
      data: { phase: 'countdown', stateVersion: 2 },
    });

    const room = await database
      .collection<RoomDocument>(COLLECTIONS.rooms)
      .findOne({ code: 'ABC123' });
    expect(room?.currentRound).not.toBeNull();
    const playedSongId = room!.currentRound!.songId;
    expect(
      await database
        .collection(COLLECTIONS.songs)
        .findOne({ id: playedSongId }),
    ).toMatchObject({ playCount: 1 });
    expect(
      await database.collection(COLLECTIONS.receipts).countDocuments(),
    ).toBe(1);
    expect(await database.collection(COLLECTIONS.outbox).countDocuments()).toBe(
      1,
    );

    const retry = await service.start('ABC123', 'host', input);
    expect(retry).toEqual(first);
    expect(
      await database
        .collection(COLLECTIONS.songs)
        .findOne({ id: playedSongId }),
    ).toMatchObject({ playCount: 1 });
    expect(
      await database.collection(COLLECTIONS.receipts).countDocuments(),
    ).toBe(1);
    expect(await database.collection(COLLECTIONS.outbox).countDocuments()).toBe(
      1,
    );
  });
});

function createMongoService(client: MongoClient, database: Db): MongoService {
  return {
    collection: <T extends Document>(name: string) =>
      database.collection<T>(name),
    transaction: async <T>(work: (session: ClientSession) => Promise<T>) =>
      client.withSession((session) =>
        session.withTransaction(() => work(session), {
          readConcern: { level: 'snapshot' },
          writeConcern: { w: 'majority' },
          readPreference: 'primary',
        }),
      ),
  } as unknown as MongoService;
}

function createLeaseToken(): RoomLeaseToken {
  return {
    roomCode: 'ABC123',
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date(Date.now() + 60_000),
  };
}

const config: SongGuessConfig = {
  gameType: 'song-guess',
  totalRounds: 5,
  answerTimeSeconds: 30,
  startPercent: 20,
  autoNextRound: false,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
};

function createRoom(): RoomDocument {
  const now = new Date();
  return {
    code: 'ABC123',
    phase: 'lobby',
    config,
    participants: [
      {
        id: 'host',
        name: 'Host',
        normalizedName: 'host',
        tokenHash: 'hash',
        isHost: true,
        joinedAt: now,
        score: 0,
        correctAnswers: 0,
        streak: 0,
      },
    ],
    gameId: null,
    roundRevision: 0,
    roundNumber: 0,
    currentRound: null,
    reveal: null,
    history: [],
    queue: [],
    playedSongIds: [],
    ownerInstanceId: 'instance-a',
    ownerEpoch: 1,
    leaseExpiresAt: new Date(Date.now() + 60_000),
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 1,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
  };
}

function createSongs() {
  return Array.from({ length: 5 }, (_, index) => ({
    id: index + 1,
    name: `Song ${index + 1} - Artist`,
    songName: `Song ${index + 1}`,
    videoUrl: `https://youtube.test/${index + 1}`,
    resourceUrl: `https://image.test/${index + 1}.jpg`,
    playCount: 0,
    create_at: new Date(),
  }));
}
