import { randomUUID } from 'node:crypto';
import { MongoClient, type Db } from 'mongodb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RoomSnapshot } from '../../src/contracts/types.js';
import type { SongGuessControlResult } from '../../src/song-guess/song-guess.types.js';
import { proxyMongoUrl, proxyRedisUrl } from './cluster-fault.utils.js';
import { TcpFaultProxy } from './TcpFaultProxy.js';
import { COLLECTIONS } from '../../src/persistence/collections.js';
import type { RoomDocument } from '../../src/rooms/room.document.js';
import type { SessionResult } from '../../src/rooms/rooms.service.js';
import {
  command,
  connectClient,
  requireSuccess,
  requestId,
  sync,
  type ClusterClient,
} from './cluster-client.utils.js';
import {
  freePort,
  startClusterProcess,
  stopClusterProcess,
  waitForCondition,
  type ClusterProcess,
} from './cluster-process.utils.js';

const mongoUri = process.env.TEST_MONGODB_URI;
const redisUrl = process.env.TEST_REDIS_URL;
const supportsMongoFault =
  mongoUri?.startsWith('mongodb://') && !new URL(mongoUri).host.includes(',');
const describeCluster =
  mongoUri && redisUrl && process.env.TEST_CLUSTER_ISOLATED === '1'
    ? describe.sequential
    : describe.skip;
const config = {
  gameType: 'song-guess' as const,
  totalRounds: 5,
  answerTimeSeconds: 120,
  startPercent: 20,
  autoNextRound: false,
  keepMusicFullTime: false,
  progressiveThumbnailReveal: true,
  comboStreakEnabled: true,
};

describeCluster('two-instance cluster and fault injection', () => {
  const suffix = randomUUID().replaceAll('-', '');
  const databaseName = `uwu_cluster_test_${suffix}`;
  const sockets: ClusterClient[] = [];
  let client: MongoClient;
  let database: Db;
  let appA: ClusterProcess;
  let appB: ClusterProcess;
  let portA: number;
  let portB: number;
  let redisProxy: TcpFaultProxy | undefined;
  let mongoProxy: TcpFaultProxy | undefined;
  let appMongoUri: string;
  let appRedisUrl: string;

  beforeAll(async () => {
    client = new MongoClient(mongoUri!);
    await client.connect();
    database = client.db(databaseName);
    await database.collection(COLLECTIONS.songs).insertMany(
      Array.from({ length: 5 }, (_, index) => ({
        id: index + 1,
        name: `Cluster Song ${index + 1} - Artist`,
        songName: `Cluster Song ${index + 1}`,
        videoUrl: `https://video.test/cluster/${index + 1}`,
        resourceUrl: `https://image.test/cluster/${index + 1}`,
        playCount: 0,
        create_at: new Date(),
      })),
    );
    const redisFault = await proxyRedisUrl(redisUrl!);
    redisProxy = redisFault.proxy;
    appRedisUrl = redisFault.url;
    const mongoFault = await proxyMongoUrl(mongoUri!);
    mongoProxy = mongoFault?.proxy;
    appMongoUri = mongoFault?.uri ?? mongoUri!;
    portA = await freePort();
    portB = await freePort();
    appA = await startClusterProcess(
      portA,
      `cluster-a-${suffix}`,
      appMongoUri,
      databaseName,
      appRedisUrl,
    );
    appB = await startClusterProcess(
      portB,
      `cluster-b-${suffix}`,
      appMongoUri,
      databaseName,
      appRedisUrl,
    );
  });

  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await Promise.all([stopClusterProcess(appA), stopClusterProcess(appB)]);
    await Promise.all([redisProxy?.close(), mongoProxy?.close()]);
    if (client) {
      if (database && databaseName.startsWith('uwu_cluster_test_')) {
        await database.dropDatabase();
      }
      await client.close();
    }
  });

  async function connect(url: string): Promise<ClusterClient> {
    const socket = await connectClient(url);
    sockets.push(socket);
    return socket;
  }

  async function createRoom(host: ClusterClient): Promise<SessionResult> {
    return requireSuccess(
      await command<SessionResult>(host, 'room:create', {
        requestId: requestId(),
        name: 'Host',
        config,
      }),
    );
  }

  async function restartA(): Promise<void> {
    await stopClusterProcess(appA);
    appA = await startClusterProcess(
      portA,
      `cluster-a-restart-${suffix}`,
      appMongoUri,
      databaseName,
      appRedisUrl,
    );
  }

  it('routes across instances and sends viewer-specific snapshots', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    const guest = await connect(appB.url);
    const joined = requireSuccess(
      await command<SessionResult>(guest, 'room:join', {
        requestId: requestId(),
        code: room.code,
        name: 'Guest',
      }),
    );
    expect(joined.snapshot.participants).toHaveLength(2);

    const hostUpdates: RoomSnapshot[] = [];
    const guestUpdates: RoomSnapshot[] = [];
    host.on('room:snapshot', (snapshot: RoomSnapshot) =>
      hostUpdates.push(snapshot),
    );
    guest.on('room:snapshot', (snapshot: RoomSnapshot) =>
      guestUpdates.push(snapshot),
    );

    const start = requireSuccess(
      await command<SongGuessControlResult>(host, 'song-guess:start', {
        requestId: requestId(),
      }),
    );
    expect(start).toMatchObject({ phase: 'countdown' });
    await waitForCondition(
      async () =>
        hostUpdates.some(
          (snapshot) => snapshot.stateVersion >= start.stateVersion,
        ) &&
        guestUpdates.some(
          (snapshot) => snapshot.stateVersion >= start.stateVersion,
        ),
    );
    expect(hostUpdates.at(-1)?.viewer?.id).toBe(room.participantId);
    expect(guestUpdates.at(-1)?.viewer?.id).toBe(joined.participantId);
    await waitForCondition(
      async () => (await sync(guest)).phase === 'playing',
      10_000,
    );
    const guestView = await sync(guest);
    expect(guestView.viewer?.id).toBe(joined.participantId);
    expect(guestView.round?.id).toBeTruthy();
    expect(JSON.stringify(guestView)).not.toContain('songName');

    const answer = requireSuccess(
      await command(guest, 'song-guess:answer', {
        requestId: requestId(),
        roundId: guestView.round!.id,
        roundRevision: guestView.round!.revision,
        answer: 'Cluster Song 1',
      }),
    );
    expect(answer).toHaveProperty('points');
    await waitForCondition(
      async () => (await sync(host)).round?.submittedCount === 1,
    );
    expect((await sync(guest)).round?.viewerAnswered).toBe(true);
    expect((await sync(host)).round?.viewerAnswered).toBe(false);
  });

  it('retries a start after the owner dies around commit without a double mutation', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    const startId = requestId();
    const first = command<SongGuessControlResult>(host, 'song-guess:start', {
      requestId: startId,
    }).catch(() => null);
    await stopClusterProcess(appA);
    await first;

    const backup = await connect(appB.url);
    requireSuccess(
      await command<SessionResult>(backup, 'room:resume', {
        requestId: requestId(),
        code: room.code,
        participantId: room.participantId,
        token: room.token,
      }),
    );
    let retry: SongGuessControlResult | undefined;
    await waitForCondition(async () => {
      const result = await command<SongGuessControlResult>(
        backup,
        'song-guess:start',
        { requestId: startId },
      );
      if (!result.ok && result.retryable) return false;
      retry = requireSuccess(result);
      return true;
    }, 25_000);
    expect(retry).toHaveProperty('roundId');
    const persisted = await database
      .collection<RoomDocument>(COLLECTIONS.rooms)
      .findOne({ code: room.code });
    expect(persisted?.roundNumber).toBe(1);
    expect(persisted?.currentRound?.id).toBe(retry?.roundId);
    expect(
      await database.collection(COLLECTIONS.receipts).countDocuments({
        scope: `song-guess:start:${room.code}:${room.participantId}`,
        requestId: startId,
      }),
    ).toBe(1);
    await restartA();
  });

  it('pauses after owner death following commit, then resumes with old token', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    const guest = await connect(appB.url);
    requireSuccess(
      await command<SessionResult>(guest, 'room:join', {
        requestId: requestId(),
        code: room.code,
        name: 'Guest',
      }),
    );
    const startId = requestId();
    const committed = requireSuccess(
      await command<SongGuessControlResult>(host, 'song-guess:start', {
        requestId: startId,
      }),
    );
    await waitForCondition(
      async () => (await sync(guest)).phase === 'playing',
      10_000,
    );
    await stopClusterProcess(appA);
    await waitForCondition(
      async () => (await sync(guest)).phase === 'paused',
      25_000,
    );

    const resumedHost = await connect(appB.url);
    const resumed = requireSuccess(
      await command<SessionResult>(resumedHost, 'room:resume', {
        requestId: requestId(),
        code: room.code,
        participantId: room.participantId,
        token: room.token,
      }),
    );
    expect(resumed.snapshot.phase).toBe('paused');
    expect(resumed.snapshot.round?.id).toBe(committed.roundId);
    const retry = requireSuccess(
      await command<SongGuessControlResult>(resumedHost, 'song-guess:start', {
        requestId: startId,
      }),
    );
    expect(retry).toEqual(committed);
    const continued = requireSuccess(
      await command<SongGuessControlResult>(
        resumedHost,
        'song-guess:continue',
        {
          requestId: requestId(),
        },
      ),
    );
    expect(continued).toMatchObject({
      roundRevision: committed.roundRevision + 1,
    });
    await restartA();
  });

  it('restarts both instances and resumes a saved session', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    requireSuccess(
      await command(host, 'song-guess:start', { requestId: requestId() }),
    );
    await stopClusterProcess(appA);
    await stopClusterProcess(appB);
    await restartA();
    appB = await startClusterProcess(
      portB,
      `cluster-b-restart-${suffix}`,
      appMongoUri,
      databaseName,
      appRedisUrl,
    );

    const resumedSocket = await connect(appB.url);
    const resumed = requireSuccess(
      await command<SessionResult>(resumedSocket, 'room:resume', {
        requestId: requestId(),
        code: room.code,
        participantId: room.participantId,
        token: room.token,
      }),
    );
    expect(resumed.snapshot.round?.id).toBeTruthy();
    await waitForCondition(
      async () => (await sync(resumedSocket)).phase === 'paused',
      25_000,
    );
    requireSuccess(
      await command(resumedSocket, 'song-guess:continue', {
        requestId: requestId(),
      }),
    );
  });

  it('recovers readiness and routing after Redis connection loss', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    redisProxy!.block();
    try {
      await waitForCondition(
        async () => !(await fetch(`${appA.url}/health/ready`)).ok,
        15_000,
      );
    } finally {
      redisProxy!.restore();
    }
    await waitForCondition(
      async () =>
        (await fetch(`${appA.url}/health/ready`)).ok &&
        (await fetch(`${appB.url}/health/ready`)).ok,
      20_000,
    );
    const guest = await connect(appB.url);
    const joined = requireSuccess(
      await command<SessionResult>(guest, 'room:join', {
        requestId: requestId(),
        code: room.code,
        name: 'Guest',
      }),
    );
    expect(joined.code).toBe(room.code);
    const snapshots: RoomSnapshot[] = [];
    guest.on('room:snapshot', (snapshot: RoomSnapshot) =>
      snapshots.push(snapshot),
    );
    const started = requireSuccess(
      await command<SongGuessControlResult>(host, 'song-guess:start', {
        requestId: requestId(),
      }),
    );
    await waitForCondition(async () =>
      snapshots.some(
        (snapshot) => snapshot.stateVersion >= started.stateVersion,
      ),
    );
  });

  it.skipIf(!supportsMongoFault)(
    'recovers readiness and room reads after MongoDB connection loss',
    async () => {
      const host = await connect(appA.url);
      const room = await createRoom(host);
      mongoProxy!.block();
      try {
        await waitForCondition(
          async () => !(await fetch(`${appA.url}/health/ready`)).ok,
          15_000,
        );
      } finally {
        mongoProxy!.restore();
      }
      await waitForCondition(
        async () =>
          (await fetch(`${appA.url}/health/ready`)).ok &&
          (await fetch(`${appB.url}/health/ready`)).ok,
        25_000,
      );
      expect((await sync(host)).code).toBe(room.code);
      const snapshots: RoomSnapshot[] = [];
      host.on('room:snapshot', (snapshot: RoomSnapshot) =>
        snapshots.push(snapshot),
      );
      const started = requireSuccess(
        await command<SongGuessControlResult>(host, 'song-guess:start', {
          requestId: requestId(),
        }),
      );
      await waitForCondition(async () =>
        snapshots.some(
          (snapshot) => snapshot.stateVersion >= started.stateVersion,
        ),
      );
    },
  );

  it('plays five rounds with 50 users split across both instances and reports ACK latency', async () => {
    const host = await connect(appA.url);
    const room = await createRoom(host);
    const players = [host];
    for (let offset = 0; offset < 49; offset += 5) {
      const batch = await Promise.all(
        Array.from({ length: Math.min(5, 49 - offset) }, async (_, index) => {
          const number = offset + index + 1;
          const socket = await connect(number % 2 === 0 ? appA.url : appB.url);
          requireSuccess(
            await command<SessionResult>(socket, 'room:join', {
              requestId: requestId(),
              code: room.code,
              name: `Player ${number}`,
            }),
          );
          return socket;
        }),
      );
      players.push(...batch);
    }
    expect((await sync(host)).participants).toHaveLength(50);
    const latencyMs: number[] = [];
    requireSuccess(
      await command(host, 'song-guess:start', { requestId: requestId() }),
    );

    for (let roundNumber = 1; roundNumber <= 5; roundNumber += 1) {
      await waitForCondition(
        async () => (await sync(host)).phase === 'playing',
        10_000,
      );
      const round = (await sync(host)).round!;
      expect(round.roundNumber).toBe(roundNumber);
      await Promise.all(
        players.map(async (socket) => {
          const started = performance.now();
          requireSuccess(
            await command(
              socket,
              'song-guess:answer',
              {
                requestId: requestId(),
                roundId: round.id,
                roundRevision: round.revision,
                answer: 'Unknown song',
              },
              45_000,
            ),
          );
          latencyMs.push(performance.now() - started);
        }),
      );
      expect((await sync(host)).round?.submittedCount).toBe(50);
      requireSuccess(
        await command(host, 'song-guess:skip', { requestId: requestId() }),
      );
      requireSuccess(
        await command(host, 'song-guess:next', { requestId: requestId() }),
      );
    }
    expect((await sync(host)).phase).toBe('finished');

    const ordered = latencyMs.sort((left, right) => left - right);
    const percentile = (fraction: number) =>
      Math.round(ordered[Math.ceil(ordered.length * fraction) - 1]);
    const metrics = {
      players: players.length,
      rounds: 5,
      acknowledgements: ordered.length,
      p50Ms: percentile(0.5),
      p95Ms: percentile(0.95),
      maxMs: Math.round(ordered.at(-1)!),
    };
    console.info(`CLUSTER_ACK_LATENCY ${JSON.stringify(metrics)}`);
    expect(metrics.acknowledgements).toBe(250);
  }, 180_000);
});
