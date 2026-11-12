import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { environment } from '../config/environment.js';
import { RedisService } from '../persistence/redis.service.js';
import type { GifResult, GiphyGif } from './gifs.types.js';
import { normalizeGifQuery, toGifResult } from './gifs.utils.js';

const GIPHY_API = 'https://api.giphy.com/v1/gifs/search';
const MAX_RESULTS = 24;
const CACHE_SECONDS = 30 * 60;

@ApiTags('gifs')
@Controller('api/gifs')
export class GifsController {
  constructor(private readonly redis: RedisService) {}

  @Get()
  @ApiOperation({ summary: 'Search approved Giphy results' })
  @ApiQuery({ name: 'q', required: false, type: String })
  async search(@Query('q') rawQuery = ''): Promise<{ gifs: GifResult[] }> {
    const apiKey = environment().GIPHY_API_KEY;
    const query = normalizeGifQuery(rawQuery);
    if (!apiKey || !query) return { gifs: [] };

    const cacheKey = `sg:v1:gifs:${query}`;
    const cached = await this.redis.getClient().get(cacheKey);
    if (cached) return { gifs: JSON.parse(cached) as GifResult[] };

    const parameters = new URLSearchParams({
      api_key: apiKey,
      q: query,
      limit: String(MAX_RESULTS),
      rating: 'pg-13',
      bundle: 'messaging_non_clips',
      lang: 'vi',
      country_code: 'VN',
    });
    const response = await fetch(`${GIPHY_API}?${parameters}`, {
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return { gifs: [] };
    const body = (await response.json()) as { data?: GiphyGif[] };
    const gifs = (body.data ?? []).flatMap(toGifResult).slice(0, MAX_RESULTS);
    await this.redis.getClient().set(cacheKey, JSON.stringify(gifs), {
      EX: gifs.length > 0 ? CACHE_SECONDS : 5 * 60,
    });
    return { gifs };
  }
}
