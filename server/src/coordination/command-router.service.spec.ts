import { describe, expect, it, vi } from 'vitest';
import type { RedisService } from '../persistence/redis.service.js';
import { CommandRouterService } from './command-router.service.js';
import type { RoomLeaseRepository } from './room-lease.repository.js';
import type { RoomLeaseService } from './room-lease.service.js';

function createRouter(owner: {
  status: 'owned';
  ownerInstanceId: string;
  ownerEpoch: number;
  leaseExpiresAt: Date;
}) {
  const redis = {
    isReady: () => false,
  } as unknown as RedisService;
  const leases = {
    ownerId: () => 'instance-local',
  } as RoomLeaseService;
  const repository = {
    findOwner: vi.fn().mockResolvedValue(owner),
  } as unknown as RoomLeaseRepository;
  return new CommandRouterService(redis, leases, repository);
}

describe('CommandRouterService', () => {
  it('executes locally when this instance owns the room', async () => {
    const router = createRouter({
      status: 'owned',
      ownerInstanceId: 'instance-local',
      ownerEpoch: 3,
      leaseExpiresAt: new Date(Date.now() + 10_000),
    });
    const executeLocally = vi.fn().mockResolvedValue({
      ok: true,
      data: { source: 'local' },
    });

    await expect(
      router.route('ABC123', 'room.join', {}, executeLocally),
    ).resolves.toEqual({ ok: true, data: { source: 'local' } });
    expect(executeLocally).toHaveBeenCalledOnce();
  });

  it('returns a retryable error when a remote owner exists but Redis is down', async () => {
    const router = createRouter({
      status: 'owned',
      ownerInstanceId: 'instance-remote',
      ownerEpoch: 4,
      leaseExpiresAt: new Date(Date.now() + 10_000),
    });
    const executeLocally = vi.fn();

    await expect(
      router.route('ABC123', 'room.join', {}, executeLocally),
    ).resolves.toEqual({
      ok: false,
      error: 'SERVICE_UNAVAILABLE',
      retryable: true,
    });
    expect(executeLocally).not.toHaveBeenCalled();
  });
});
