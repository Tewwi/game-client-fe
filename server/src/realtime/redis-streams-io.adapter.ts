import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-streams-adapter';
import { createClient, type RedisClientType } from 'redis';
import type { Server, ServerOptions } from 'socket.io';
import { environment } from '../config/environment.js';

export class RedisStreamsIoAdapter extends IoAdapter {
  private redisClient: RedisClientType | undefined;

  constructor(app: INestApplicationContext) {
    super(app);
  }

  async connect(): Promise<void> {
    const url = environment().REDIS_URL;
    if (!url) return;
    this.redisClient = createClient({ url });
    await this.redisClient.connect();
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    const server = super.createIOServer(port, options) as Server;
    if (this.redisClient) {
      server.adapter(
        createAdapter(this.redisClient, {
          streamName: 'sg:v1:socket.io',
          sessionKeyPrefix: 'sg:v1:sio:session:',
          onlyPlaintext: true,
        }),
      );
    }
    return server;
  }

  async dispose(): Promise<void> {
    if (this.redisClient?.isOpen) await this.redisClient.quit();
  }
}
