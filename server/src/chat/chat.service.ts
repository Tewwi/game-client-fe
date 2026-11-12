import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ChatSendInput } from '../contracts/schemas.js';
import type { Ack, ChatMessage } from '../contracts/types.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import { RedisService } from '../persistence/redis.service.js';
import { RoomsService } from '../rooms/rooms.service.js';
import type { ChatMessageDocument } from './chat.types.js';
import { isAllowedChatGif, toChatMessage } from './chat.utils.js';

const CHAT_TTL_MS = 6 * 60 * 60 * 1_000;
const CHAT_WINDOW_MS = 10_000;
const CHAT_LIMIT = 5;
const CHAT_PHASES = new Set(['lobby', 'roundReveal']);
@Injectable()
export class ChatService {
  constructor(
    private readonly mongo: MongoService,
    private readonly redis: RedisService,
    private readonly rooms: RoomsService,
  ) {}

  async send(
    roomCode: string,
    participantId: string,
    input: ChatSendInput,
  ): Promise<Ack<ChatMessage>> {
    const membership = await this.rooms.member(roomCode, participantId);
    if (!membership) return { ok: false, error: 'NOT_IN_ROOM' };
    if (!CHAT_PHASES.has(membership.room.phase)) {
      return { ok: false, error: 'CHAT_DISABLED' };
    }
    if ('gifUrl' in input && !isAllowedChatGif(input.gifUrl)) {
      return { ok: false, error: 'INVALID_GIF_URL' };
    }

    const existing = await this.messages().findOne({
      roomCode: membership.room.code,
      participantId,
      requestId: input.requestId,
    });
    if (existing) return { ok: true, data: toChatMessage(existing) };
    if (!(await this.consumeRateLimit(membership.room.code, participantId))) {
      return { ok: false, error: 'RATE_LIMITED', retryable: true };
    }

    const sentAt = new Date();
    const message: ChatMessageDocument = {
      id: randomUUID(),
      roomCode: membership.room.code,
      requestId: input.requestId,
      participantId,
      participantName: membership.participant.name,
      text: 'text' in input ? input.text.trim() : '',
      gif: 'gifUrl' in input ? input.gifUrl : null,
      sentAt: sentAt.toISOString(),
      expiresAt: new Date(sentAt.getTime() + CHAT_TTL_MS),
    };
    try {
      await this.messages().insertOne(message);
      return { ok: true, data: toChatMessage(message) };
    } catch (error) {
      const retry = await this.messages().findOne({
        roomCode: membership.room.code,
        participantId,
        requestId: input.requestId,
      });
      if (retry) return { ok: true, data: toChatMessage(retry) };
      throw error;
    }
  }

  async history(
    roomCode: string,
    participantId: string,
  ): Promise<Ack<ChatMessage[]>> {
    const membership = await this.rooms.member(roomCode, participantId);
    if (!membership) return { ok: false, error: 'NOT_IN_ROOM' };
    const messages = await this.messages()
      .find({ roomCode: membership.room.code })
      .sort({ sentAt: -1 })
      .limit(100)
      .toArray();
    return { ok: true, data: messages.reverse().map(toChatMessage) };
  }

  private messages() {
    return this.mongo.collection<ChatMessageDocument>(COLLECTIONS.chatMessages);
  }

  private async consumeRateLimit(
    roomCode: string,
    participantId: string,
  ): Promise<boolean> {
    const now = Date.now();
    const key = `sg:v1:chat:rate:${roomCode}:${participantId}`;
    const result = await this.redis.getClient().eval(
      `redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
       local count = redis.call('ZCARD', KEYS[1])
       if count >= tonumber(ARGV[2]) then return 0 end
       redis.call('ZADD', KEYS[1], ARGV[3], ARGV[4])
       redis.call('PEXPIRE', KEYS[1], ARGV[5])
       return 1`,
      {
        keys: [key],
        arguments: [
          String(now - CHAT_WINDOW_MS),
          String(CHAT_LIMIT),
          String(now),
          `${now}:${randomUUID()}`,
          String(CHAT_WINDOW_MS),
        ],
      },
    );
    return result === 1;
  }
}
