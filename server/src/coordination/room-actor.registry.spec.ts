import { describe, expect, it } from 'vitest';
import { RoomActorRegistry } from './room-actor.registry.js';

describe('RoomActorRegistry', () => {
  it('serializes one room while other rooms stay independent', async () => {
    const registry = new RoomActorRegistry();
    const order: string[] = [];
    let releaseFirst!: () => void;
    const barrier = new Promise<void>((resolve) => (releaseFirst = resolve));
    const first = registry.execute('ABC123', async () => {
      order.push('first:start');
      await barrier;
      order.push('first:end');
    });
    const second = registry.execute('abc123', async () => order.push('second'));
    await registry.execute('XYZ789', async () => order.push('other'));
    expect(order).toEqual(['first:start', 'other']);
    releaseFirst();
    await Promise.all([first, second]);
    expect(order).toEqual(['first:start', 'other', 'first:end', 'second']);
  });

  it('continues after a failed command', async () => {
    const registry = new RoomActorRegistry();
    await expect(
      registry.execute('ABC123', async () =>
        Promise.reject(new Error('failed')),
      ),
    ).rejects.toThrow('failed');
    await expect(registry.execute('ABC123', async () => 'next')).resolves.toBe(
      'next',
    );
  });
});
