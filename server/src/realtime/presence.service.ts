import { Injectable } from '@nestjs/common';
import { RedisService } from '../persistence/redis.service.js';
import { presenceKey } from './presence.utils.js';

const PRESENCE_TTL_MS = 90_000;

@Injectable()
export class PresenceService {
  constructor(private readonly redis: RedisService) {}

  async connect(
    roomCode: string,
    participantId: string,
    connectionId: string,
  ): Promise<string | null> {
    const client = this.redis.getClient();
    const key = presenceKey(roomCode, participantId);
    const previous = await client.get(key);
    await client.set(key, connectionId, { PX: PRESENCE_TTL_MS });
    return previous;
  }

  async heartbeat(
    roomCode: string,
    participantId: string,
    connectionId: string,
  ): Promise<boolean> {
    const result = await this.redis.getClient().eval(
      `if redis.call('GET', KEYS[1]) == ARGV[1] then
         redis.call('PEXPIRE', KEYS[1], ARGV[2])
         return 1
       end
       return 0`,
      {
        keys: [presenceKey(roomCode, participantId)],
        arguments: [connectionId, String(PRESENCE_TTL_MS)],
      },
    );
    return result === 1;
  }

  async disconnect(
    roomCode: string,
    participantId: string,
    connectionId: string,
  ): Promise<void> {
    await this.redis.getClient().eval(
      `if redis.call('GET', KEYS[1]) == ARGV[1] then
         return redis.call('DEL', KEYS[1])
       end
       return 0`,
      {
        keys: [presenceKey(roomCode, participantId)],
        arguments: [connectionId],
      },
    );
  }

  async onlineParticipantIds(
    roomCode: string,
    participantIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    if (participantIds.length === 0) return new Set();
    const keys = participantIds.map((participantId) =>
      presenceKey(roomCode, participantId),
    );
    const connections = await this.redis.getClient().mGet(keys);
    return new Set(
      participantIds.filter((_, index) => connections[index] !== null),
    );
  }
}
