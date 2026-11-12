import {
  ConnectedSocket,
  MessageBody,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import {
  answerSchema,
  chatSendSchema,
  continueSongGuessSchema,
  createRoomSchema,
  joinRoomSchema,
  nextSongGuessSchema,
  rematchSongGuessSchema,
  resumeRoomSchema,
  skipSongGuessSchema,
  startSongGuessSchema,
} from '../contracts/schemas.js';
import type { Ack, ChatMessage } from '../contracts/types.js';
import { environment } from '../config/environment.js';
import { ChatService } from '../chat/chat.service.js';
import { RoomsService, type SessionResult } from '../rooms/rooms.service.js';
import { RoomCommandRoutingService } from '../rooms/room-command-routing.service.js';
import { SongGuessCommandRoutingService } from '../song-guess/song-guess-command-routing.service.js';
import { PresenceService } from './presence.service.js';
import { RoomSnapshotPublisher } from './room-snapshot.publisher.js';
import { invalidPayload, notInRoom } from './gateway-ack.utils.js';
import { withOnlinePresence } from './snapshot-presence.utils.js';

type SocketData = { roomCode?: string; participantId?: string };
type GameSocket = Socket<
  Record<string, never>,
  Record<string, never>,
  Record<string, never>,
  SocketData
>;

@WebSocketGateway({
  path: '/socket.io',
  cors: {
    origin: environment()
      .CORS_ORIGINS.split(',')
      .map((origin) => origin.trim()),
    credentials: true,
  },
  connectionStateRecovery: { maxDisconnectionDuration: 120_000 },
})
export class GameGateway implements OnGatewayInit, OnGatewayDisconnect {
  @WebSocketServer()
  private readonly server: Server;

  constructor(
    private readonly rooms: RoomsService,
    private readonly roomCommands: RoomCommandRoutingService,
    private readonly songGuessCommands: SongGuessCommandRoutingService,
    private readonly presence: PresenceService,
    private readonly chat: ChatService,
    private readonly snapshots: RoomSnapshotPublisher,
  ) {}

  afterInit(server: Server): void {
    this.snapshots.bind(server);
  }

  @SubscribeMessage('system:ping')
  async ping(@ConnectedSocket() socket: GameSocket) {
    if (socket.data.roomCode && socket.data.participantId) {
      await this.presence.heartbeat(
        socket.data.roomCode,
        socket.data.participantId,
        socket.id,
      );
    }
    return { ok: true, data: { serverTime: new Date().toISOString() } };
  }

  @SubscribeMessage('room:create')
  async create(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    const parsed = createRoomSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    const result = await this.rooms.create(parsed.data);
    return this.attachSession(socket, result);
  }

  @SubscribeMessage('room:join')
  async join(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    const parsed = joinRoomSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    const result = await this.roomCommands.join(parsed.data);
    return this.attachSession(socket, result);
  }

  @SubscribeMessage('room:resume')
  async resume(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    const parsed = resumeRoomSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    const result = await this.rooms.resume(parsed.data);
    return this.attachSession(socket, result);
  }

  @SubscribeMessage('room:sync')
  async sync(@ConnectedSocket() socket: GameSocket) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const snapshot = await this.rooms.snapshot(
      socket.data.roomCode,
      socket.data.participantId,
    );
    return snapshot
      ? { ok: true, data: await withOnlinePresence(snapshot, this.presence) }
      : { ok: false, error: 'ROOM_NOT_FOUND' };
  }

  @SubscribeMessage('chat:send')
  async sendChat(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ): Promise<Ack<ChatMessage>> {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = chatSendSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    const result = await this.chat.send(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
    if (result.ok)
      this.server.to(socket.data.roomCode).emit('chat:message', result.data);
    return result;
  }

  @SubscribeMessage('chat:history')
  async chatHistory(@ConnectedSocket() socket: GameSocket) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    return this.chat.history(socket.data.roomCode, socket.data.participantId);
  }

  @SubscribeMessage('song-guess:start')
  async startSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = startSongGuessSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.start(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  @SubscribeMessage('song-guess:answer')
  async answerSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = answerSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.answer(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  @SubscribeMessage('song-guess:skip')
  async skipSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = skipSongGuessSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.skip(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  @SubscribeMessage('song-guess:next')
  async nextSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = nextSongGuessSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.next(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  @SubscribeMessage('song-guess:continue')
  async continueSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = continueSongGuessSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.continue(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  @SubscribeMessage('song-guess:rematch')
  async rematchSongGuess(
    @MessageBody() payload: unknown,
    @ConnectedSocket() socket: GameSocket,
  ) {
    if (!socket.data.roomCode || !socket.data.participantId) return notInRoom();
    const parsed = rematchSongGuessSchema.safeParse(payload);
    if (!parsed.success) return invalidPayload();
    return this.songGuessCommands.rematch(
      socket.data.roomCode,
      socket.data.participantId,
      parsed.data,
    );
  }

  async handleDisconnect(socket: GameSocket): Promise<void> {
    if (!socket.data.roomCode || !socket.data.participantId) return;
    await this.presence
      .disconnect(socket.data.roomCode, socket.data.participantId, socket.id)
      .catch(() => undefined);
  }

  private async attachSession(
    socket: GameSocket,
    result: Ack<SessionResult>,
  ): Promise<Ack<SessionResult>> {
    if (!result.ok) return result;

    await this.attach(socket, result.data.code, result.data.participantId);
    return {
      ok: true,
      data: {
        ...result.data,
        snapshot: await withOnlinePresence(result.data.snapshot, this.presence),
      },
    };
  }

  private async attach(
    socket: GameSocket,
    roomCode: string,
    participantId: string,
  ): Promise<void> {
    if (socket.data.roomCode) await socket.leave(socket.data.roomCode);
    const previousConnection = await this.presence.connect(
      roomCode,
      participantId,
      socket.id,
    );
    if (previousConnection && previousConnection !== socket.id) {
      this.server.to(previousConnection).emit('session:replaced');
    }
    socket.data.roomCode = roomCode;
    socket.data.participantId = participantId;
    await socket.join(roomCode);
  }
}
