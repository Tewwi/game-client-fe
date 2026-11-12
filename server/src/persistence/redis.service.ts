import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createClient } from 'redis';
import { environment } from '../config/environment.js';

export type RedisClient = ReturnType<typeof createClient>;

@Injectable()
export class RedisService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(RedisService.name);
  private client: RedisClient | undefined;

  async onModuleInit(): Promise<void> {
    const url = environment().REDIS_URL;
    if (!url) {
      this.logger.warn('REDIS_URL is not configured; readiness will fail');
      return;
    }
    this.client = createClient({ url });
    this.client.on('error', (error) =>
      this.logger.error('Redis client error', error),
    );
    try {
      await this.client.connect();
    } catch (error) {
      this.logger.error('Redis connection failed', error);
      this.client = undefined;
    }
  }

  isReady(): boolean {
    return this.client?.isReady === true;
  }

  getClient(): RedisClient {
    if (!this.client?.isReady) {
      throw new ServiceUnavailableException('REDIS_UNAVAILABLE');
    }
    return this.client;
  }

  async duplicate(): Promise<RedisClient> {
    const duplicate = this.getClient().duplicate();
    await duplicate.connect();
    return duplicate;
  }

  async ping(): Promise<boolean> {
    if (!this.client?.isReady) return false;
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.client?.isOpen) await this.client.quit();
  }
}
