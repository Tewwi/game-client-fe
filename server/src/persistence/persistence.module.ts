import { Global, Module } from '@nestjs/common';
import { MongoService } from './mongo.service.js';
import { RedisService } from './redis.service.js';

@Global()
@Module({
  providers: [MongoService, RedisService],
  exports: [MongoService, RedisService],
})
export class PersistenceModule {}
