import { Injectable } from '@nestjs/common';
import type { Server } from 'socket.io';
import type { RoomSnapshot } from '../contracts/types.js';
import type { RoomDocument } from '../rooms/room.document.js';
import { toSnapshot } from '../rooms/room.mapper.js';
import { PresenceService } from './presence.service.js';

@Injectable()
export class RoomSnapshotPublisher {
  private server: Server | undefined;

  constructor(private readonly presence: PresenceService) {}

  bind(server: Server): void {
    this.server = server;
  }

  isReady(): boolean {
    return this.server !== undefined;
  }

  async publish(room: RoomDocument): Promise<void> {
    if (!this.server) throw new Error('REALTIME_SERVER_NOT_READY');
    const sockets = await this.server.in(room.code).fetchSockets();
    if (sockets.length === 0) return;

    const participantIds = room.participants.map(
      (participant) => participant.id,
    );
    const participants = new Set(participantIds);
    const online = await this.presence.onlineParticipantIds(
      room.code,
      participantIds,
    );
    const snapshots = new Map<string, RoomSnapshot>();

    for (const socket of sockets) {
      const participantId = socket.data.participantId as string | undefined;
      if (!participantId || !participants.has(participantId)) continue;
      let snapshot = snapshots.get(participantId);
      if (!snapshot) {
        snapshot = toSnapshot(room, participantId, online);
        snapshots.set(participantId, snapshot);
      }
      socket.emit('room:snapshot', snapshot);
    }
  }
}
