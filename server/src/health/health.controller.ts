import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { MongoService } from '../persistence/mongo.service.js';
import { RedisService } from '../persistence/redis.service.js';

@Controller('health')
export class HealthController {
  constructor(
    private readonly mongo: MongoService,
    private readonly redis: RedisService,
  ) {}

  @Get('live')
  live(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  async ready(): Promise<unknown> {
    const [mongodb, redis] = await Promise.all([
      this.mongo.ping(),
      this.redis.ping(),
    ]);
    if (!mongodb || !redis) {
      throw new ServiceUnavailableException({
        status: 'not_ready',
        dependencies: { mongodb, redis },
      });
    }
    return { status: 'ready', dependencies: { mongodb, redis } };
  }
}
