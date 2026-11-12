import {
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Ack } from '../contracts/types.js';
import {
  RedisService,
  type RedisClient,
} from '../persistence/redis.service.js';
import { RoomLeaseRepository } from './room-lease.repository.js';
import { RoomLeaseService } from './room-lease.service.js';
import type {
  PendingCommand,
  RoutedCommandEnvelope,
  RoutedCommandHandler,
  RoutedCommandResponse,
} from './command-routing.types.js';
import {
  commandStream,
  delay,
  messageFields,
  normalizeRoomCode,
  redisValueToString,
  responseStream,
  serializeEnvelope,
  serviceUnavailable,
} from './command-routing.utils.js';
import {
  commandEnvelopeSchema,
  commandResponseSchema,
} from './command-routing.schemas.js';

const COMMAND_TIMEOUT_MS = 8_000;
const READ_BLOCK_MS = 1_000;
const STREAM_MAX_LENGTH = 2_000;
const STREAM_TTL_SECONDS = 60 * 60;

@Injectable()
export class CommandRouterService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(CommandRouterService.name);
  private readonly handlers = new Map<string, RoutedCommandHandler>();
  private readonly pending = new Map<string, PendingCommand>();
  private commandReader: RedisClient | undefined;
  private responseReader: RedisClient | undefined;
  private stopping = false;

  constructor(
    private readonly redis: RedisService,
    private readonly leases: RoomLeaseService,
    private readonly leaseRepository: RoomLeaseRepository,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.redis.isReady()) {
      this.logger.warn(
        'Redis is unavailable; remote command routing is disabled',
      );
      return;
    }
    try {
      [this.commandReader, this.responseReader] = await Promise.all([
        this.redis.duplicate(),
        this.redis.duplicate(),
      ]);
      void this.consumeCommands();
      void this.consumeResponses();
    } catch (error) {
      this.logger.error('Failed to start command routing readers', error);
      await this.closeReaders();
    }
  }

  registerHandler(commandType: string, handler: RoutedCommandHandler): void {
    if (this.handlers.has(commandType)) {
      throw new Error(`COMMAND_HANDLER_ALREADY_REGISTERED:${commandType}`);
    }
    this.handlers.set(commandType, handler);
  }

  async route<T>(
    roomCode: string,
    commandType: string,
    payload: unknown,
    executeLocally: () => Promise<Ack<T>>,
  ): Promise<Ack<T>> {
    const code = normalizeRoomCode(roomCode);
    try {
      const owner = await this.leaseRepository.findOwner(code, new Date());
      if (
        owner.status !== 'owned' ||
        owner.ownerInstanceId === this.leases.ownerId()
      ) {
        return executeLocally();
      }
      if (!this.redis.isReady()) return serviceUnavailable();
      return (await this.sendRemoteCommand(
        owner.ownerInstanceId,
        code,
        commandType,
        payload,
      )) as Ack<T>;
    } catch {
      return serviceUnavailable();
    }
  }

  async onApplicationShutdown(): Promise<void> {
    this.stopping = true;
    for (const [correlationId, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.resolve(serviceUnavailable());
      this.pending.delete(correlationId);
    }
    await this.closeReaders();
  }

  private async sendRemoteCommand(
    ownerInstanceId: string,
    roomCode: string,
    commandType: string,
    payload: unknown,
  ): Promise<Ack<unknown>> {
    const correlationId = randomUUID();
    const now = new Date();
    const envelope: RoutedCommandEnvelope = {
      correlationId,
      commandType,
      roomCode,
      sourceInstanceId: this.leases.ownerId(),
      replyStream: responseStream(this.leases.ownerId()),
      payload,
      createdAt: now.toISOString(),
      deadlineAt: new Date(now.getTime() + COMMAND_TIMEOUT_MS).toISOString(),
    };

    return new Promise<Ack<unknown>>((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        resolve(serviceUnavailable());
      }, COMMAND_TIMEOUT_MS);
      timer.unref();
      this.pending.set(correlationId, { resolve, timer });

      void this.publish(
        commandStream(ownerInstanceId),
        serializeEnvelope(envelope),
      ).catch(() => {
        const pending = this.pending.get(correlationId);
        if (!pending) return;
        clearTimeout(pending.timer);
        this.pending.delete(correlationId);
        pending.resolve(serviceUnavailable());
      });
    });
  }

  private async consumeCommands(): Promise<void> {
    const reader = this.commandReader;
    if (!reader) return;
    const stream = commandStream(this.leases.ownerId());
    let lastId = '0-0';

    while (!this.stopping) {
      try {
        const results = await reader.xRead(
          { key: stream, id: lastId },
          { BLOCK: READ_BLOCK_MS, COUNT: 20 },
        );
        for (const result of results ?? []) {
          for (const entry of result.messages) {
            lastId = redisValueToString(entry.id);
            await this.handleCommand(messageFields(entry.message));
          }
        }
      } catch (error) {
        if (this.stopping) return;
        this.logger.error('Command stream read failed', error);
        await delay(250);
      }
    }
  }

  private async consumeResponses(): Promise<void> {
    const reader = this.responseReader;
    if (!reader) return;
    const stream = responseStream(this.leases.ownerId());
    let lastId = '0-0';

    while (!this.stopping) {
      try {
        const results = await reader.xRead(
          { key: stream, id: lastId },
          { BLOCK: READ_BLOCK_MS, COUNT: 20 },
        );
        for (const result of results ?? []) {
          for (const entry of result.messages) {
            lastId = redisValueToString(entry.id);
            this.handleResponse(messageFields(entry.message));
          }
        }
      } catch (error) {
        if (this.stopping) return;
        this.logger.error('Command response stream read failed', error);
        await delay(250);
      }
    }
  }

  private async handleCommand(fields: Record<string, string>): Promise<void> {
    const parsed = commandEnvelopeSchema.safeParse(fields);
    if (!parsed.success) return;
    const envelope = parsed.data;
    let result: Ack<unknown>;

    if (Date.now() > new Date(envelope.deadlineAt).getTime()) {
      result = serviceUnavailable();
    } else {
      const handler = this.handlers.get(envelope.commandType);
      if (!handler) {
        result = { ok: false, error: 'COMMAND_NOT_SUPPORTED' };
      } else {
        try {
          result = await handler(JSON.parse(envelope.payload) as unknown);
        } catch {
          result = serviceUnavailable();
        }
      }
    }

    const response: RoutedCommandResponse = {
      correlationId: envelope.correlationId,
      result,
    };
    await this.publish(envelope.replyStream, {
      correlationId: response.correlationId,
      result: JSON.stringify(response.result),
    }).catch(() => undefined);
  }

  private handleResponse(fields: Record<string, string>): void {
    const parsed = commandResponseSchema.safeParse(fields);
    if (!parsed.success) return;
    const pending = this.pending.get(parsed.data.correlationId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(parsed.data.correlationId);
    try {
      pending.resolve(JSON.parse(parsed.data.result) as Ack<unknown>);
    } catch {
      pending.resolve(serviceUnavailable());
    }
  }

  private async publish(
    stream: string,
    fields: Record<string, string>,
  ): Promise<void> {
    const client = this.redis.getClient();
    await client.xAdd(stream, '*', fields, {
      TRIM: {
        strategy: 'MAXLEN',
        strategyModifier: '~',
        threshold: STREAM_MAX_LENGTH,
      },
    });
    await client.expire(stream, STREAM_TTL_SECONDS);
  }

  private async closeReaders(): Promise<void> {
    const readers = [this.commandReader, this.responseReader];
    this.commandReader = undefined;
    this.responseReader = undefined;
    await Promise.allSettled(
      readers.map(async (reader) => {
        if (reader?.isOpen) await reader.close();
      }),
    );
  }
}
