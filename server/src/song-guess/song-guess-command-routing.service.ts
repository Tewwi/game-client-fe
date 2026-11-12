import { Injectable, OnModuleInit } from '@nestjs/common';
import type { AnswerInput, RoomMutationInput } from '../contracts/schemas.js';
import type { Ack } from '../contracts/types.js';
import { CommandRouterService } from '../coordination/command-router.service.js';
import {
  routedAnswerCommandSchema,
  routedControlCommandSchema,
} from './song-guess.schemas.js';
import { SongGuessService } from './song-guess.service.js';
import type {
  RoutedControlCommand,
  SongGuessAnswerResult,
  SongGuessControlResult,
} from './song-guess.types.js';

const COMMANDS = {
  start: 'song-guess.start',
  answer: 'song-guess.answer',
  skip: 'song-guess.skip',
  next: 'song-guess.next',
  continue: 'song-guess.continue',
  rematch: 'song-guess.rematch',
} as const;

@Injectable()
export class SongGuessCommandRoutingService implements OnModuleInit {
  constructor(
    private readonly router: CommandRouterService,
    private readonly game: SongGuessService,
  ) {}

  onModuleInit(): void {
    this.registerControlHandler(COMMANDS.start, (command) =>
      this.game.start(command.roomCode, command.participantId, command.input),
    );
    this.registerControlHandler(COMMANDS.skip, (command) =>
      this.game.skip(command.roomCode, command.participantId, command.input),
    );
    this.registerControlHandler(COMMANDS.next, (command) =>
      this.game.next(command.roomCode, command.participantId, command.input),
    );
    this.registerControlHandler(COMMANDS.continue, (command) =>
      this.game.continue(
        command.roomCode,
        command.participantId,
        command.input,
      ),
    );
    this.registerControlHandler(COMMANDS.rematch, (command) =>
      this.game.rematch(command.roomCode, command.participantId, command.input),
    );
    this.router.registerHandler(COMMANDS.answer, async (payload) => {
      const parsed = routedAnswerCommandSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: 'INVALID_PAYLOAD' };
      return this.game.answer(
        parsed.data.roomCode,
        parsed.data.participantId,
        parsed.data.input,
        new Date(parsed.data.acceptedAt),
      );
    });
  }

  start(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.routeControl(COMMANDS.start, roomCode, participantId, input);
  }

  answer(
    roomCode: string,
    participantId: string,
    input: AnswerInput,
  ): Promise<Ack<SongGuessAnswerResult>> {
    const acceptedAt = new Date();
    const payload = {
      roomCode,
      participantId,
      input,
      acceptedAt: acceptedAt.toISOString(),
    };
    return this.router.route(roomCode, COMMANDS.answer, payload, () =>
      this.game.answer(roomCode, participantId, input, acceptedAt),
    );
  }

  skip(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.routeControl(COMMANDS.skip, roomCode, participantId, input);
  }

  next(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.routeControl(COMMANDS.next, roomCode, participantId, input);
  }

  continue(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.routeControl(COMMANDS.continue, roomCode, participantId, input);
  }

  rematch(
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    return this.routeControl(COMMANDS.rematch, roomCode, participantId, input);
  }

  private routeControl(
    commandType: string,
    roomCode: string,
    participantId: string,
    input: RoomMutationInput,
  ): Promise<Ack<SongGuessControlResult>> {
    const payload = { roomCode, participantId, input };
    return this.router.route(roomCode, commandType, payload, () => {
      switch (commandType) {
        case COMMANDS.start:
          return this.game.start(roomCode, participantId, input);
        case COMMANDS.skip:
          return this.game.skip(roomCode, participantId, input);
        case COMMANDS.next:
          return this.game.next(roomCode, participantId, input);
        case COMMANDS.continue:
          return this.game.continue(roomCode, participantId, input);
        case COMMANDS.rematch:
          return this.game.rematch(roomCode, participantId, input);
        default:
          return Promise.resolve({
            ok: false,
            error: 'COMMAND_NOT_SUPPORTED',
          });
      }
    });
  }

  private registerControlHandler(
    commandType: string,
    handler: (command: RoutedControlCommand) => Promise<Ack<unknown>>,
  ): void {
    this.router.registerHandler(commandType, async (payload) => {
      const parsed = routedControlCommandSchema.safeParse(payload);
      if (!parsed.success) return { ok: false, error: 'INVALID_PAYLOAD' };
      return handler(parsed.data);
    });
  }
}
