import { describe, expect, it } from 'vitest';
import { MongoService } from './mongo.service.js';

describe('MongoService recovery', () => {
  it('restores readiness when a previously disconnected client responds again', async () => {
    let available = false;
    const service = new MongoService();
    Object.assign(service, {
      client: {
        db: () => ({
          command: async () => {
            if (!available) throw new Error('MongoDB unavailable');
            return { ok: 1 };
          },
        }),
      },
      connected: true,
    });

    expect(await service.ping()).toBe(false);
    expect(service.isReady()).toBe(false);
    available = true;
    expect(await service.ping()).toBe(true);
    expect(service.isReady()).toBe(true);
  });
});
