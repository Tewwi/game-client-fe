import { Injectable } from '@nestjs/common';
import type { ClientSession } from 'mongodb';
import { COLLECTIONS } from '../persistence/collections.js';
import { MongoService } from '../persistence/mongo.service.js';
import type { OutboxDocument } from '../persistence/outbox.document.js';
import { createRoomStateChangedEvent } from '../persistence/outbox.utils.js';
import type { RoomDocument } from '../rooms/room.document.js';
import {
  buildFencedRoomFilter,
  leaseIsActive,
  shouldPauseForTakeover,
} from './room-lease.policy.js';
import type {
  LeaseAcquireResult,
  RoomLeaseToken,
  RoomOwnerLookup,
} from './room-lease.types.js';
import { checkpointRoundForTakeover } from './room-recovery.utils.js';
import { normalizeRoomCode, toRoomLeaseToken } from './room-lease.utils.js';

const ACQUIRE_ATTEMPTS = 5;

@Injectable()
export class RoomLeaseRepository {
  constructor(private readonly mongo: MongoService) {}

  async acquire(
    roomCode: string,
    ownerInstanceId: string,
    now: Date,
    leaseExpiresAt: Date,
  ): Promise<LeaseAcquireResult> {
    const code = normalizeRoomCode(roomCode);

    for (let attempt = 0; attempt < ACQUIRE_ATTEMPTS; attempt += 1) {
      const room = await this.rooms().findOne({
        code,
        closeAfter: null,
      });
      if (!room) return { status: 'room_not_found' };

      const foreignOwner = this.activeForeignOwner(room, ownerInstanceId, now);
      if (foreignOwner) return foreignOwner;

      if (
        room.ownerInstanceId === ownerInstanceId &&
        leaseIsActive(room.leaseExpiresAt, now)
      ) {
        const renewed = await this.renewDuringAcquire(
          room,
          ownerInstanceId,
          now,
          leaseExpiresAt,
        );
        if (renewed) return renewed;
        continue;
      }

      const acquired = await this.takeOwnership(
        room,
        ownerInstanceId,
        now,
        leaseExpiresAt,
      );
      if (acquired) return acquired;
    }

    return this.resolveAcquireContention(code);
  }

  private activeForeignOwner(
    room: RoomDocument,
    ownerInstanceId: string,
    now: Date,
  ): LeaseAcquireResult | null {
    if (
      !room.ownerInstanceId ||
      room.ownerInstanceId === ownerInstanceId ||
      !leaseIsActive(room.leaseExpiresAt, now)
    ) {
      return null;
    }

    return {
      status: 'unavailable',
      ownerInstanceId: room.ownerInstanceId,
      leaseExpiresAt: room.leaseExpiresAt,
    };
  }

  private async renewDuringAcquire(
    room: RoomDocument,
    ownerInstanceId: string,
    now: Date,
    leaseExpiresAt: Date,
  ): Promise<LeaseAcquireResult | null> {
    const renewed = await this.rooms().findOneAndUpdate(
      {
        code: room.code,
        ownerInstanceId,
        ownerEpoch: room.ownerEpoch,
        leaseExpiresAt: { $gt: now },
        closeAfter: null,
      },
      { $set: { leaseExpiresAt, checkpointAt: now } },
      { returnDocument: 'after' },
    );
    if (!renewed) return null;

    return {
      status: 'acquired',
      takeover: false,
      token: toRoomLeaseToken(renewed),
    };
  }

  private async takeOwnership(
    room: RoomDocument,
    ownerInstanceId: string,
    now: Date,
    leaseExpiresAt: Date,
  ): Promise<LeaseAcquireResult | null> {
    const takeover = shouldPauseForTakeover(room);
    return this.mongo.transaction(async (session) => {
      const updated = await this.rooms().findOneAndUpdate(
        {
          code: room.code,
          stateVersion: room.stateVersion,
          ownerInstanceId: room.ownerInstanceId,
          ownerEpoch: room.ownerEpoch,
          leaseExpiresAt: room.leaseExpiresAt,
          closeAfter: null,
        },
        {
          $set: {
            ownerInstanceId,
            ownerEpoch: room.ownerEpoch + 1,
            leaseExpiresAt,
            checkpointAt: now,
            updatedAt: now,
            phase: takeover ? 'paused' : room.phase,
            pausedFromPhase: takeover ? room.phase : room.pausedFromPhase,
            currentRound: takeover
              ? checkpointRoundForTakeover(room)
              : room.currentRound,
          },
          $inc: { stateVersion: 1 },
        },
        { returnDocument: 'after', session },
      );
      if (!updated) return null;

      await this.outbox().insertOne(createRoomStateChangedEvent(updated, now), {
        session,
      });
      return {
        status: 'acquired',
        takeover,
        token: toRoomLeaseToken(updated),
      };
    });
  }

  private async resolveAcquireContention(
    roomCode: string,
  ): Promise<LeaseAcquireResult> {
    const latest = await this.rooms().findOne({
      code: roomCode,
      closeAfter: null,
    });
    if (!latest) return { status: 'room_not_found' };
    if (latest.ownerInstanceId && latest.leaseExpiresAt) {
      return {
        status: 'unavailable',
        ownerInstanceId: latest.ownerInstanceId,
        leaseExpiresAt: latest.leaseExpiresAt,
      };
    }
    return { status: 'room_not_found' };
  }

  async findOwner(roomCode: string, now: Date): Promise<RoomOwnerLookup> {
    const room = await this.rooms().findOne(
      { code: normalizeRoomCode(roomCode), closeAfter: null },
      {
        projection: {
          ownerInstanceId: 1,
          ownerEpoch: 1,
          leaseExpiresAt: 1,
        },
      },
    );
    if (!room) return { status: 'room_not_found' };
    if (!room.ownerInstanceId || !leaseIsActive(room.leaseExpiresAt, now)) {
      return { status: 'unowned' };
    }
    return {
      status: 'owned',
      ownerInstanceId: room.ownerInstanceId,
      ownerEpoch: room.ownerEpoch,
      leaseExpiresAt: room.leaseExpiresAt,
    };
  }

  async renew(
    token: RoomLeaseToken,
    now: Date,
    leaseExpiresAt: Date,
  ): Promise<RoomLeaseToken | null> {
    const room = await this.rooms().findOneAndUpdate(
      {
        code: token.roomCode,
        ownerInstanceId: token.ownerInstanceId,
        ownerEpoch: token.ownerEpoch,
        leaseExpiresAt: { $gt: now },
        closeAfter: null,
      },
      {
        $set: {
          leaseExpiresAt,
          checkpointAt: now,
        },
      },
      { returnDocument: 'after' },
    );
    return room ? toRoomLeaseToken(room) : null;
  }

  async replaceFenced(
    room: RoomDocument,
    expectedStateVersion: number,
    token: RoomLeaseToken,
    now: Date,
    session: ClientSession,
  ): Promise<boolean> {
    const result = await this.rooms().replaceOne(
      buildFencedRoomFilter(token, expectedStateVersion, now),
      room,
      { session },
    );
    return result.matchedCount === 1;
  }

  private rooms() {
    return this.mongo.collection<RoomDocument>(COLLECTIONS.rooms);
  }

  private outbox() {
    return this.mongo.collection<OutboxDocument>(COLLECTIONS.outbox);
  }
}
