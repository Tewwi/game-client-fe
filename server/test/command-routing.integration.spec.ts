import { createClient, type RedisClientType } from 'redis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CommandRouterService } from '../src/coordination/command-router.service.js';
import type { RoomLeaseRepository } from '../src/coordination/room-lease.repository.js';
import type { RoomLeaseService } from '../src/coordination/room-lease.service.js';
import type { RedisService } from '../src/persistence/redis.service.js';

const redisUrl = process.env.TEST_REDIS_URL;
const describeWithRedis = redisUrl ? describe : describe.skip;

describeWithRedis('CommandRouterService Redis Streams integration', () => {
  let client: RedisClientType;
  let caller: CommandRouterService;
  let owner: CommandRouterService;

  beforeAll(async () => {
    client = createClient({ url: redisUrl });
    await client.connect();
    const redis = {
      isReady: () => client.isReady,
      getClient: () => client,
      duplicate: async () => {
        const duplicate = client.duplicate();
        await duplicate.connect();
        return duplicate;
      },
    } as unknown as RedisService;
    const ownerId = 'integration-owner-b';
    const ownerLookup = {
      findOwner: async () => ({
        status: 'owned' as const,
        ownerInstanceId: ownerId,
        ownerEpoch: 2,
        leaseExpiresAt: new Date(Date.now() + 15_000),
      }),
    } as unknown as RoomLeaseRepository;
    caller = new CommandRouterService(
      redis,
      { ownerId: () => 'integration-caller-a' } as RoomLeaseService,
      ownerLookup,
    );
    owner = new CommandRouterService(
      redis,
      { ownerId: () => ownerId } as RoomLeaseService,
      ownerLookup,
    );
    owner.registerHandler('test.echo', async (payload) => ({
      ok: true,
      data: payload,
    }));
    await owner.onModuleInit();
    await caller.onModuleInit();
  });

  afterAll(async () => {
    await Promise.all([
      caller?.onApplicationShutdown(),
      owner?.onApplicationShutdown(),
    ]);
    if (client?.isOpen) {
      await client.del([
        'sg:v1:commands:integration-owner-b',
        'sg:v1:command-responses:integration-caller-a',
      ]);
      await client.quit();
    }
  });

  it('routes a command to the owner and correlates the response', async () => {
    const result = await caller.route(
      'ABC123',
      'test.echo',
      { answer: 42 },
      async () => ({ ok: false, error: 'SHOULD_NOT_RUN_LOCALLY' }),
    );
    expect(result).toEqual({ ok: true, data: { answer: 42 } });
  });
});
