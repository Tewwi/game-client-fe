import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { resetEnvironmentForTests } from '../config/environment.js';
import { CatalogController } from './catalog.controller.js';
import type { CatalogService } from './catalog.service.js';

describe('catalog admin authorization', () => {
  const list = vi.fn().mockResolvedValue({ ok: true, songs: [] });
  const add = vi.fn().mockResolvedValue({ ok: true, song: { id: 1 } });
  const normalize = vi.fn().mockResolvedValue({ ok: true, normalized: true });
  const status = vi.fn().mockResolvedValue({ ok: true, source: 'mongo', songCount: 1 });
  const controller = new CatalogController({ list, add, normalize, status } as unknown as CatalogService);

  beforeEach(() => {
    vi.stubEnv('ADMIN_TOKEN_SECRET', 'test-admin-token');
    resetEnvironmentForTests();
    vi.clearAllMocks();
  });

  it('rejects missing and incorrect tokens on admin endpoints', () => {
    expect(() => controller.list(undefined, {})).toThrow(UnauthorizedException);
    expect(() => controller.add('Bearer wrong', {})).toThrow(UnauthorizedException);
    expect(() => controller.normalize('Bearer wrong', {})).toThrow(UnauthorizedException);
    expect(() => controller.refresh('Bearer wrong')).toThrow(UnauthorizedException);
    expect(list).not.toHaveBeenCalled();
  });

  it('accepts a token and validates catalog input', async () => {
    const authorization = 'Bearer test-admin-token';
    await controller.list(authorization, { page: '2', limit: '15', sortBy: 'name', order: 'asc' });
    expect(list).toHaveBeenCalledWith({ page: 2, limit: 15, sortBy: 'name', order: 'asc' });
    await controller.add(authorization, { name: 'Example', youtubeUrl: 'https://youtu.be/FN7ALfpGxiI' });
    expect(add).toHaveBeenCalled();
    await controller.normalize(authorization, { threshold: 0 });
    expect(normalize).toHaveBeenCalledWith(0);
    await controller.refresh(authorization);
    expect(status).toHaveBeenCalled();
  });
});
