import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ClientSession } from 'mongodb';
import type {
  CreateRoomInput,
  JoinRoomInput,
  ResumeRoomInput,
} from '../contracts/schemas.js';
import type {
  Ack,
  PublicRoomSummary,
  RoomSnapshot,
} from '../contracts/types.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import type { OutboxDocument } from '../persistence/outbox.document.js';
import { createRoomStateChangedEvent } from '../persistence/outbox.utils.js';
import { CredentialService } from '../security/credential.service.js';
import { FencedWriteError } from '../coordination/fenced-write.error.js';
import { LeaseUnavailableError } from '../coordination/lease-unavailable.error.js';
import { RoomLeaseRepository } from '../coordination/room-lease.repository.js';
import { RoomLeaseService } from '../coordination/room-lease.service.js';
import { RoomNotFoundLeaseError } from '../coordination/room-not-found-lease.error.js';
import type { RoomLeaseToken } from '../coordination/room-lease.types.js';
import type {
  ParticipantDocument,
  ReceiptDocument,
  RoomDocument,
} from './room.document.js';
import { toPublicSummary, toSnapshot } from './room.mapper.js';
import { RoomCommandError } from './room-command.error.js';
import {
  createRoomCode,
  hashCommandPayload,
  isDuplicateKeyError,
  normalizeParticipantName,
  normalizeRoomCode,
} from './room.utils.js';

const RECEIPT_TTL_MS = 24 * 60 * 60 * 1_000; // 24 hours
const CLOSED_ROOM_TTL_MS = 24 * 60 * 60 * 1_000; // 24 hours

export type SessionResult = {
  code: string;
  participantId: string;
  token: string;
  snapshot: RoomSnapshot;
};

@Injectable()
export class RoomsService {
  constructor(
    private readonly mongo: MongoService,
    private readonly credentials: CredentialService,
    private readonly leases: RoomLeaseService,
    private readonly leaseRepository: RoomLeaseRepository,
  ) {}

  async create(input: CreateRoomInput): Promise<Ack<SessionResult>> {
    const scope = 'room:create';
    const payloadHash = hashCommandPayload(input);
    const previous = await this.readReceipt(
      scope,
      input.requestId,
      payloadHash,
    );
    if (previous) return previous;

    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        return await this.createRoom(input, scope, payloadHash);
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          const receipt = await this.readReceipt(
            scope,
            input.requestId,
            payloadHash,
          );
          if (receipt) return receipt;
          continue;
        }
        throw error;
      }
    }
    return { ok: false, error: 'ROOM_CODE_EXHAUSTED', retryable: true };
  }

  async join(input: JoinRoomInput): Promise<Ack<SessionResult>> {
    const code = normalizeRoomCode(input.code);
    const scope = `room:join:${code}`;
    const payloadHash = hashCommandPayload(input);
    const previous = await this.readReceipt(
      scope,
      input.requestId,
      payloadHash,
    );
    if (previous) return previous;

    const token = this.credentials.issueToken();
    const participant = this.createParticipant(input.name, token, false);

    try {
      return await this.leases.executeAsOwner(code, async (leaseToken) => {
        return this.joinAsOwner(
          input,
          code,
          scope,
          payloadHash,
          participant,
          token,
          leaseToken,
        );
      });
    } catch (error) {
      return this.handleJoinError(error, scope, input.requestId, payloadHash);
    }
  }

  async resume(input: ResumeRoomInput): Promise<Ack<SessionResult>> {
    const code = normalizeRoomCode(input.code);
    const room = await this.rooms().findOne({ code, closeAfter: null });
    if (!room) return { ok: false, error: 'ROOM_NOT_FOUND' };
    const participant = room.participants.find(
      (entry) => entry.id === input.participantId,
    );
    if (
      !participant ||
      !this.credentials.verifyToken(input.token, participant.tokenHash)
    ) {
      return { ok: false, error: 'INVALID_SESSION' };
    }
    return {
      ok: true,
      data: {
        code,
        participantId: participant.id,
        token: input.token,
        snapshot: toSnapshot(room, participant.id),
      },
    };
  }

  async snapshot(
    code: string,
    participantId: string | null,
  ): Promise<RoomSnapshot | null> {
    const room = await this.rooms().findOne({
      code: normalizeRoomCode(code),
      closeAfter: null,
    });
    return room ? toSnapshot(room, participantId) : null;
  }

  async list(): Promise<PublicRoomSummary[]> {
    const rooms = await this.rooms()
      .find({ closeAfter: null })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    return rooms.map(toPublicSummary);
  }

  async publicRoom(code: string): Promise<PublicRoomSummary | null> {
    const room = await this.rooms().findOne({
      code: normalizeRoomCode(code),
      closeAfter: null,
    });
    return room ? toPublicSummary(room) : null;
  }

  async member(
    code: string,
    participantId: string,
  ): Promise<{
    room: RoomDocument;
    participant: ParticipantDocument;
  } | null> {
    const room = await this.rooms().findOne({
      code: normalizeRoomCode(code),
      closeAfter: null,
    });
    if (!room) return null;
    const participant = room.participants.find(
      (entry) => entry.id === participantId,
    );
    return participant ? { room, participant } : null;
  }

  async close(code: string): Promise<Ack<Record<string, never>>> {
    const normalizedCode = normalizeRoomCode(code);
    try {
      return await this.leases.executeAsOwner(
        normalizedCode,
        async (leaseToken) => {
          await this.mongo.transaction(async (session) => {
            const room = await this.rooms().findOne(
              { code: normalizedCode, closeAfter: null },
              { session },
            );
            if (!room) throw new RoomCommandError('ROOM_NOT_FOUND');
            const expectedStateVersion = room.stateVersion;
            const now = new Date();
            room.phase = 'finished';
            room.pausedFromPhase = null;
            room.updatedAt = now;
            room.checkpointAt = now;
            room.closeAfter = new Date(now.getTime() + CLOSED_ROOM_TTL_MS);
            room.stateVersion += 1;
            const replaced = await this.leaseRepository.replaceFenced(
              room,
              expectedStateVersion,
              leaseToken,
              now,
              session,
            );
            if (!replaced) throw new FencedWriteError();
          });
          return { ok: true, data: {} };
        },
      );
    } catch (error) {
      if (
        error instanceof RoomNotFoundLeaseError ||
        error instanceof RoomCommandError
      ) {
        return { ok: false, error: 'ROOM_NOT_FOUND' };
      }
      if (
        error instanceof LeaseUnavailableError ||
        error instanceof FencedWriteError
      ) {
        return { ok: false, error: 'SERVICE_UNAVAILABLE', retryable: true };
      }
      throw error;
    }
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

  private createParticipant(
    name: string,
    token: string,
    isHost: boolean,
  ): ParticipantDocument {
    return {
      id: randomUUID(),
      name: name.trim(),
      normalizedName: normalizeParticipantName(name),
      tokenHash: this.credentials.hashToken(token),
      isHost,
      joinedAt: new Date(),
      score: 0,
      correctAnswers: 0,
      streak: 0,
    };
  }

  private async createRoom(
    input: CreateRoomInput,
    scope: string,
    payloadHash: string,
  ): Promise<Ack<SessionResult>> {
    const code = createRoomCode();
    const token = this.credentials.issueToken();
    const participant = this.createParticipant(input.name, token, true);
    const now = new Date();
    const initialLease = this.leases.createInitialLease(code, now);
    const room = this.buildRoom(input, participant, initialLease, now);
    const result: SessionResult = {
      code,
      participantId: participant.id,
      token,
      snapshot: toSnapshot(room, participant.id),
    };

    await this.mongo.transaction(async (session) => {
      await this.rooms().insertOne(room, { session });
      await this.insertReceipt(
        scope,
        input.requestId,
        payloadHash,
        result,
        session,
      );
    });
    this.leases.trackCreatedLease(initialLease);

    return { ok: true, data: result };
  }

  private buildRoom(
    input: CreateRoomInput,
    participant: ParticipantDocument,
    lease: RoomLeaseToken,
    now: Date,
  ): RoomDocument {
    return {
      code: lease.roomCode,
      phase: 'lobby',
      config: input.config,
      participants: [participant],
      gameId: null,
      roundRevision: 0,
      roundNumber: 0,
      currentRound: null,
      reveal: null,
      history: [],
      queue: [],
      playedSongIds: [],
      ownerInstanceId: lease.ownerInstanceId,
      ownerEpoch: lease.ownerEpoch,
      leaseExpiresAt: lease.leaseExpiresAt,
      pausedFromPhase: null,
      checkpointAt: now,
      stateVersion: 1,
      createdAt: now,
      updatedAt: now,
      closeAfter: null,
    };
  }

  private async joinAsOwner(
    input: JoinRoomInput,
    code: string,
    scope: string,
    payloadHash: string,
    participant: ParticipantDocument,
    token: string,
    leaseToken: RoomLeaseToken,
  ): Promise<Ack<SessionResult>> {
    const duplicate = await this.readReceipt(
      scope,
      input.requestId,
      payloadHash,
    );
    if (duplicate) return duplicate;

    let result: SessionResult | undefined;
    await this.mongo.transaction(async (session) => {
      result = await this.persistJoinedParticipant(
        code,
        scope,
        input.requestId,
        payloadHash,
        participant,
        token,
        leaseToken,
        session,
      );
    });

    return { ok: true, data: result! };
  }

  private async persistJoinedParticipant(
    code: string,
    scope: string,
    requestId: string,
    payloadHash: string,
    participant: ParticipantDocument,
    token: string,
    leaseToken: RoomLeaseToken,
    session: ClientSession,
  ): Promise<SessionResult> {
    const room = await this.rooms().findOne({ code }, { session });
    this.assertCanJoin(room, participant);

    const expectedStateVersion = room.stateVersion;
    const mutationTime = new Date();
    room.participants.push(participant);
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

    const result: SessionResult = {
      code,
      participantId: participant.id,
      token,
      snapshot: toSnapshot(room, participant.id),
    };
    await this.insertReceipt(scope, requestId, payloadHash, result, session);
    await this.outbox().insertOne(
      createRoomStateChangedEvent(room, mutationTime),
      { session },
    );

    return result;
  }

  private assertCanJoin(
    room: RoomDocument | null,
    participant: ParticipantDocument,
  ): asserts room is RoomDocument {
    if (!room || room.closeAfter) throw new RoomCommandError('ROOM_NOT_FOUND');
    if (room.participants.length >= 50) throw new RoomCommandError('ROOM_FULL');
    if (
      room.participants.some(
        (entry) => entry.normalizedName === participant.normalizedName,
      )
    ) {
      throw new RoomCommandError('NAME_TAKEN');
    }
  }

  private async handleJoinError(
    error: unknown,
    scope: string,
    requestId: string,
    payloadHash: string,
  ): Promise<Ack<SessionResult>> {
    if (error instanceof RoomCommandError) {
      return { ok: false, error: error.code };
    }
    if (error instanceof RoomNotFoundLeaseError) {
      return { ok: false, error: 'ROOM_NOT_FOUND' };
    }
    if (
      error instanceof LeaseUnavailableError ||
      error instanceof FencedWriteError
    ) {
      return { ok: false, error: 'SERVICE_UNAVAILABLE', retryable: true };
    }
    if (isDuplicateKeyError(error)) {
      const receipt = await this.readReceipt(scope, requestId, payloadHash);
      if (receipt) return receipt;
    }
    throw error;
  }

  private async readReceipt(
    scope: string,
    requestId: string,
    payloadHash: string,
  ): Promise<Ack<SessionResult> | null> {
    const receipt = await this.receipts().findOne({ scope, requestId });
    if (!receipt) return null;
    if (receipt.payloadHash !== payloadHash) {
      return { ok: false, error: 'IDEMPOTENCY_CONFLICT' };
    }
    return {
      ok: true,
      data: this.credentials.decryptJson<SessionResult>(
        receipt.encryptedResult,
      ),
    };
  }

  private async insertReceipt(
    scope: string,
    requestId: string,
    payloadHash: string,
    result: SessionResult,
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
}
