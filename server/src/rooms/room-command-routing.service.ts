import { Injectable, OnModuleInit } from '@nestjs/common';
import { CommandRouterService } from '../coordination/command-router.service.js';
import { joinRoomSchema, type JoinRoomInput } from '../contracts/schemas.js';
import type { Ack } from '../contracts/types.js';
import { RoomsService, type SessionResult } from './rooms.service.js';

const JOIN_COMMAND = 'room.join';

@Injectable()
export class RoomCommandRoutingService implements OnModuleInit {
  constructor(
    private readonly router: CommandRouterService,
    private readonly rooms: RoomsService,
  ) {}

  onModuleInit(): void {
    this.router.registerHandler(JOIN_COMMAND, async (payload) => {
      const parsed = joinRoomSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: 'INVALID_PAYLOAD' };
      return this.rooms.join(parsed.data);
    });
  }

  join(input: JoinRoomInput): Promise<Ack<SessionResult>> {
    return this.router.route(input.code, JOIN_COMMAND, input, () =>
      this.rooms.join(input),
    );
  }
}
