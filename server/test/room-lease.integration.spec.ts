import { randomUUID } from 'node:crypto';
import {
  type ClientSession,
  type Collection,
  type Db,
  type Document,
  MongoClient,
} from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RoomLeaseRepository } from '../src/coordination/room-lease.repository.js';
import type { SongGuessConfig } from '../src/contracts/types.js';
import type { MongoService } from '../src/persistence/mongo.service.js';
import type { RoomDocument } from '../src/rooms/room.document.js';

const uri = process.env.TEST_MONGODB_URI;
const describeWithMongo = uri ? describe : describe.skip;

describeWithMongo('RoomLeaseRepository integration', () => {
  let client: MongoClient;
  let database: Db;
  let collection: Collection<RoomDocument>;
  let repository: RoomLeaseRepository;

  beforeAll(async () => {
    client = new MongoClient(uri!);
    await client.connect();
    database = client.db(`uwu_lease_test_${randomUUID().replaceAll('-', '')}`);
    collection = database.collection<RoomDocument>('sg_v1_rooms');
    const mongo = {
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
    repository = new RoomLeaseRepository(mongo);
  });

  afterAll(async () => {
    if (!client) return;
    await database.dropDatabase().catch(() => undefined);
    await client.close();
  });

  it('prevents the old owner from replacing state after takeover', async () => {
    await collection.insertOne(createRoom());
    const ownerA = await repository.acquire(
      'ABC123',
      'instance-a',
      new Date('2026-10-30T00:00:00.000Z'),
      new Date('2026-10-30T00:00:15.000Z'),
    );
    expect(ownerA.status).toBe('acquired');
    if (ownerA.status !== 'acquired')
      throw new Error('owner A did not acquire');

    const oldOwnerRoom = await collection.findOne({ code: 'ABC123' });
    expect(oldOwnerRoom).not.toBeNull();
    await collection.updateOne(
      { code: 'ABC123' },
      { $set: { leaseExpiresAt: new Date('2026-10-30T00:00:14.000Z') } },
    );

    const ownerB = await repository.acquire(
      'ABC123',
      'instance-b',
      new Date('2026-10-30T00:00:16.000Z'),
      new Date('2026-10-30T00:00:31.000Z'),
    );
    expect(ownerB.status).toBe('acquired');
    if (ownerB.status !== 'acquired')
      throw new Error('owner B did not acquire');
    expect(ownerB.takeover).toBe(true);

    const session = client.startSession();
    try {
      const staleReplacement = {
        ...oldOwnerRoom!,
        phase: 'finished' as const,
        stateVersion: oldOwnerRoom!.stateVersion + 1,
      };
      const oldOwnerWrote = await repository.replaceFenced(
        staleReplacement,
        oldOwnerRoom!.stateVersion,
        ownerA.token,
        new Date('2026-10-30T00:00:16.000Z'),
        session,
      );
      expect(oldOwnerWrote).toBe(false);

      const currentRoom = await collection.findOne({ code: 'ABC123' });
      expect(currentRoom).toMatchObject({
        phase: 'paused',
        pausedFromPhase: 'playing',
        ownerInstanceId: 'instance-b',
        ownerEpoch: 2,
      });
      expect(currentRoom?.currentRound?.playbackElapsedMs).toBe(0);
      const currentReplacement = {
        ...currentRoom!,
        stateVersion: currentRoom!.stateVersion + 1,
      };
      const currentOwnerWrote = await repository.replaceFenced(
        currentReplacement,
        currentRoom!.stateVersion,
        ownerB.token,
        new Date('2026-10-30T00:00:16.000Z'),
        session,
      );
      expect(currentOwnerWrote).toBe(true);
      expect(await database.collection('sg_v1_outbox').countDocuments()).toBe(
        2,
      );
    } finally {
      await session.endSession();
    }
  });
});

const config: SongGuessConfig = {
  gameType: 'song-guess',
  totalRounds: 10,
  answerTimeSeconds: 30,
  startPercent: 20,
  autoNextRound: true,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
};

function createRoom(): RoomDocument {
  const now = new Date('2026-10-30T00:00:00.000Z');
  return {
    code: 'ABC123',
    phase: 'playing',
    config,
    participants: [],
    gameId: 'game-1',
    roundRevision: 1,
    roundNumber: 1,
    currentRound: {
      id: 'round-1',
      revision: 1,
      roundNumber: 1,
      songId: 1,
      songName: 'Song',
      displayName: 'Song - Artist',
      videoUrl: 'https://video.test/song',
      resourceUrl: 'https://image.test/song.jpg',
      startedAt: new Date('2026-10-30T00:00:05.000Z'),
      deadlineAt: new Date('2026-10-30T00:00:35.000Z'),
      acceptanceDeadlineAt: new Date('2026-10-30T00:00:36.000Z'),
      playbackElapsedMs: 0,
      answers: [],
    },
    reveal: null,
    history: [],
    queue: [],
    playedSongIds: [],
    ownerInstanceId: null,
    ownerEpoch: 0,
    leaseExpiresAt: null,
    pausedFromPhase: null,
    checkpointAt: now,
    stateVersion: 1,
    createdAt: now,
    updatedAt: now,
    closeAfter: null,
  };
}
