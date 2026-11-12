import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ClientSession } from 'mongodb';
import type { AnswerInput, RoomMutationInput } from '../contracts/schemas.js';
import type { Ack } from '../contracts/types.js';
import { FencedWriteError } from '../coordination/fenced-write.error.js';
import { LeaseUnavailableError } from '../coordination/lease-unavailable.error.js';
import { RoomLeaseRepository } from '../coordination/room-lease.repository.js';
import { RoomLeaseService } from '../coordination/room-lease.service.js';
import type { RoomLeaseToken } from '../coordination/room-lease.types.js';
import { RoomNotFoundLeaseError } from '../coordination/room-not-found-lease.error.js';
import type { Song } from '../domain/song.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import type { OutboxDocument } from '../persistence/outbox.document.js';
import { createRoomStateChangedEvent } from '../persistence/outbox.utils.js';
import type { ReceiptDocument, RoomDocument } from '../rooms/room.document.js';
import {
  hashCommandPayload,
  isDuplicateKeyError,
  normalizeRoomCode,
} from '../rooms/room.utils.js';
import { CredentialService } from '../security/credential.service.js';
import { SongGuessCommandError } from './song-guess-command.error.js';
import type {
  MutationOutcome,
  SongGuessAnswerResult,
  SongGuessControlResult,
} from './song-guess.types.js';
import {
  activateRound,
  assertHost,
  beginNextRound,
  beginSettling,
  continuePausedRound,
  revealCurrentRound,
  startGame,
  submitAnswer,
} from './song-guess.utils.js';

const RECEIPT_TTL_MS = 24 * 60 * 60 * 1_000;

type Mutation<T> = (
  room: RoomDocument,
  session: ClientSession,
) => Promise<MutationOutcome<T>> | MutationOutcome<T>;

type MutationContext = {
  roomCode: string;
  participantId: string;
  commandType: string;
  requestId: string;
  payload: unknown;
};

@Injectable()
export class SongGuessService {
  constructor(
    private readonly mongo: MongoService,
    private readonly credentials: CredentialService,
    private readonly leases: RoomLeaseService,
    private readonly leaseRepository: RoomLeaseRepository,
  ) {}

  start(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'start',
        ...input,
        payload: input,
      },
      async (room, session) => {
        const songs = await this.songs().find({}, { session }).toArray();
        return startGame(room, participantId, songs, new Date(), 'lobby');
      },
    );
  }

  answer(
    roomCode: string,
    participantId: string,
    input: AnswerInput,
    acceptedAt = new Date(),
  ): Promise<Ack<SongGuessAnswerResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'answer',
        requestId: input.requestId,
        payload: input,
      },
      (room) =>
        submitAnswer(
          room,
          participantId,
          input.roundId,
          input.roundRevision,
          input.answer,
          acceptedAt,
        ),
    );
  }

  skip(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'skip',
        ...input,
        payload: input,
      },
      (room) => {
        assertHost(room, participantId);
        return revealCurrentRound(room, new Date(), true);
      },
    );
  }

  next(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'next',
        ...input,
        payload: input,
      },
      (room) => {
        assertHost(room, participantId);
        if (room.phase !== 'roundReveal') {
          throw new SongGuessCommandError('INVALID_PHASE');
        }
        return beginNextRound(room, new Date());
      },
    );
  }

  continue(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'continue',
        ...input,
        payload: input,
      },
      (room) => continuePausedRound(room, participantId, new Date()),
    );
  }

  rematch(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId,
        commandType: 'rematch',
        ...input,
        payload: input,
      },
      async (room, session) => {
        const songs = await this.songs().find({}, { session }).toArray();
        return startGame(room, participantId, songs, new Date(), 'finished');
      },
    );
  }

  activateDueRound(
    roomCode: string,
    roundId: string,
    revision: number,
    now = new Date(),
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executeSystemMutation(
      roomCode,
      'activate',
      roundId,
      revision,
      (room) => activateRound(room, roundId, revision, now),
    );
  }

  settleDueRound(
    roomCode: string,
    roundId: string,
    revision: number,
    now = new Date(),
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executeSystemMutation(
      roomCode,
      'settle',
      roundId,
      revision,
      (room) => beginSettling(room, roundId, revision, now),
    );
  }

  revealDueRound(
    roomCode: string,
    roundId: string,
    revision: number,
    now = new Date(),
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executeSystemMutation(
      roomCode,
      'reveal',
      roundId,
      revision,
      (room) => {
        if (
          room.currentRound?.id !== roundId ||
          room.currentRound.revision !== revision
        ) {
          throw new SongGuessCommandError('ROUND_MISMATCH');
        }
        return revealCurrentRound(room, now);
      },
    );
  }

  advanceDueRound(
    roomCode: string,
    roundId: string,
    revision: number,
    now = new Date(),
  ): Promise<Ack<SongGuessControlResult>> {
    return this.executeSystemMutation(
      roomCode,
      'next',
      roundId,
      revision,
      (room) => {
        if (room.phase !== 'roundReveal' || !room.config.autoNextRound) {
          throw new SongGuessCommandError('INVALID_PHASE');
        }
        if (
          room.currentRound?.id !== roundId ||
          room.currentRound.revision !== revision
        ) {
          throw new SongGuessCommandError('ROUND_MISMATCH');
        }
        return beginNextRound(room, now);
      },
    );
  }

  private executeSystemMutation<T>(
    roomCode: string,
    commandType: string,
    roundId: string,
    revision: number,
    mutation: Mutation<T>,
  ): Promise<Ack<T>> {
    return this.executePlayerMutation(
      {
        roomCode,
        participantId: 'system',
        commandType: `system-${commandType}`,
        requestId: `${roundId}:${revision}:${commandType}`,
        payload: { roundId, revision, commandType },
      },
      mutation,
    );
  }

  private async executePlayerMutation<T>(
    context: MutationContext,
    mutation: Mutation<T>,
  ): Promise<Ack<T>> {
    const normalized = this.normalizeContext(context);
    const payloadHash = hashCommandPayload(normalized.payload);
    const scope = this.commandScope(normalized);

    try {
      const previous = await this.readReceipt<T>(
        scope,
        normalized.requestId,
        payloadHash,
      );
      if (previous) return previous;

      return await this.leases.executeAsOwner(normalized.roomCode, (token) =>
        this.commitMutation(normalized, scope, payloadHash, token, mutation),
      );
    } catch (error) {
      return this.handleMutationError(
        error,
        scope,
        normalized.requestId,
        payloadHash,
      );
    }
  }

  private async commitMutation<T>(
    context: MutationContext,
    scope: string,
    payloadHash: string,
    leaseToken: RoomLeaseToken,
    mutation: Mutation<T>,
  ): Promise<Ack<T>> {
    return this.mongo.transaction(async (session) => {
      const duplicate = await this.readReceipt<T>(
        scope,
        context.requestId,
        payloadHash,
        session,
      );
      if (duplicate) return duplicate;

      const room = await this.rooms().findOne(
        { code: context.roomCode, closeAfter: null },
        { session },
      );
      if (!room) throw new SongGuessCommandError('ROOM_NOT_FOUND');
      const expectedStateVersion = room.stateVersion;
      const outcome = await mutation(room, session);
      const mutationTime = new Date();
      room.stateVersion += 1;
      room.updatedAt = mutationTime;
      room.checkpointAt = mutationTime;

      const replaced = await this.leaseRepository.replaceFenced(
        room,
        expectedStateVersion,
        leaseToken,
        mutationTime,
        session,
      );
      if (!replaced) throw new FencedWriteError();
      if (outcome.playedSongId !== undefined) {
        await this.incrementPlayCount(outcome.playedSongId, session);
      }
      await this.insertReceipt(
        scope,
        context.requestId,
        payloadHash,
        outcome.data,
        session,
      );
      await this.insertOutbox(room, mutationTime, session);

      return { ok: true, data: outcome.data };
    });
  }

  private async handleMutationError<T>(
    error: unknown,
    scope: string,
    requestId: string,
    payloadHash: string,
  ): Promise<Ack<T>> {
    if (error instanceof SongGuessCommandError) {
      return { ok: false, error: error.code };
    }
    if (error instanceof RoomNotFoundLeaseError) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }
    if (
      error instanceof LeaseUnavailableError ||
      error instanceof FencedWriteError ||
      error instanceof ServiceUnavailableException
    ) {
      return { ok: false, error: 'SERVICE_UNAVAILABLE', retryable: true };
    }
    if (isDuplicateKeyError(error)) {
      const receipt = await this.readReceipt<T>(scope, requestId, payloadHash);
      if (receipt) return receipt;
    }
    throw error;
  }

  private async incrementPlayCount(
    songId: number,
    session: ClientSession,
  ): Promise<void> {
    const result = await this.songs().updateOne(
      { id: songId },
      { $inc: { playCount: 1 } },
      { session },
    );
    if (result.matchedCount !== 1) {
      throw new SongGuessCommandError('CATALOG_CHANGED');
    }
  }

  private async readReceipt<T>(
    scope: string,
    requestId: string,
    payloadHash: string,
    session?: ClientSession,
  ): Promise<Ack<T> | null> {
    const receipt = await this.receipts().findOne(
      { scope, requestId },
      { session },
    );
    if (!receipt) return null;
    if (receipt.payloadHash !== payloadHash) {
      return { ok: false, error: 'IDEMPOTENCY_CONFLICT' };
    }
    return {
      ok: true,
      data: this.credentials.decryptJson<T>(receipt.encryptedResult),
    };
  }

  private async insertReceipt<T>(
    scope: string,
    requestId: string,
    payloadHash: string,
    result: T,
    session: ClientSession,
  ): Promise<void> {
    const now = new Date();
    await this.receipts().insertOne(
      {
        scope,
        requestId,
        payloadHash,
        encryptedResult: this.credentials.encryptJson(result),
        createdAt: now,
        expiresAt: new Date(now.getTime() + RECEIPT_TTL_MS),
      },
      { session },
    );
  }

  private async insertOutbox(
    room: RoomDocument,
    createdAt: Date,
    session: ClientSession,
  ): Promise<void> {
    await this.outbox().insertOne(
      createRoomStateChangedEvent(room, createdAt),
      {
        session,
      },
    );
  }

  private normalizeContext(context: MutationContext): MutationContext {
    return { ...context, roomCode: normalizeRoomCode(context.roomCode) };
  }

  private commandScope(context: MutationContext): string {
    return `song-guess:${context.commandType}:${context.roomCode}:${context.participantId}`;
  }

  private rooms() {
    return this.mongo.collection<RoomDocument>(COLLECTIONS.rooms);
  }

  private receipts() {
    return this.mongo.collection<ReceiptDocument>(COLLECTIONS.receipts);
  }

  private outbox() {
    return this.mongo.collection<OutboxDocument>(COLLECTIONS.outbox);
  }

  private songs() {
    return this.mongo.collection<Song>(COLLECTIONS.songs);
  }
}
