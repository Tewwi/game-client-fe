import { timingSafeEqual } from 'node:crypto';
import { BadRequestException, Body, Controller, Get, Headers, Post, Query, UnauthorizedException } from '@nestjs/common';
import { z } from 'zod';
import { environment } from '../config/environment.js';
import { CatalogService } from './catalog.service.js';

const listSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  sortBy: z.enum(['create_at', 'playCount', 'id', 'name']).default('create_at'),
  order: z.enum(['asc', 'desc']).default('desc'),
});
const addSchema = z.object({
  name: z.string().trim().min(1),
  songName: z.string().trim().optional(),
  youtubeUrl: z.string().trim().url(),
});
const normalizeSchema = z.object({ threshold: z.number().finite().min(0).default(0) });

@Controller('api/catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  private authorize(header: string | undefined): void {
    const secret = environment().ADMIN_TOKEN_SECRET;
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!secret || !token) throw new UnauthorizedException();
    const expected = Buffer.from(secret);
    const actual = Buffer.from(token);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException();
  }

  @Get('songs')
  list(@Headers('authorization') authorization: string | undefined, @Query() query: unknown) {
    this.authorize(authorization);
    const parsed = listSchema.safeParse(query);
    if (!parsed.success) throw new BadRequestException('Invalid query');
    return this.catalog.list(parsed.data);
  }

  @Post('songs')
  add(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    this.authorize(authorization);
    const parsed = addSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid song');
    return this.catalog.add(parsed.data);
  }

  @Post('songs/normalize')
  normalize(@Headers('authorization') authorization: string | undefined, @Body() body: unknown) {
    this.authorize(authorization);
    const parsed = normalizeSchema.safeParse(body ?? {});
    if (!parsed.success) throw new BadRequestException('Invalid threshold');
    return this.catalog.normalize(parsed.data.threshold);
  }

  @Post('refresh')
  refresh(@Headers('authorization') authorization: string | undefined) {
    this.authorize(authorization);
    return this.catalog.status();
  }
}
