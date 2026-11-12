import { describe, expect, it, vi } from 'vitest';
import type { Socket } from 'socket.io';
import type { ChatService } from '../chat/chat.service.js';
import type { RoomSnapshot } from '../contracts/types.js';
import type { RoomCommandRoutingService } from '../rooms/room-command-routing.service.js';
import type { RoomsService } from '../rooms/rooms.service.js';
import type { SongGuessCommandRoutingService } from '../song-guess/song-guess-command-routing.service.js';
import { GameGateway } from './game.gateway.js';
import type { PresenceService } from './presence.service.js';
import type { RoomSnapshotPublisher } from './room-snapshot.publisher.js';

const requestId = '11111111-1111-4111-8111-111111111111';

describe('GameGateway presence in ACK snapshots', () => {
  it.each(['create', 'join', 'resume'] as const)(
    'includes online participants after %s attaches the socket',
    async (operation) => {
      const { gateway, socket, presence } = setup();
      const payload =
        operation === 'create'
          ? {
              requestId,
              name: 'Host',
              config: {
                gameType: 'song-guess' as const,
                totalRounds: 5,
                answerTimeSeconds: 30,
                startPercent: 20,
                autoNextRound: false,
                keepMusicFullTime: false,
                progressiveThumbnailReveal: false,
                comboStreakEnabled: true,
              },
            }
          : operation === 'join'
            ? { requestId, code: 'ABC123', name: 'Guest' }
            : {
                requestId,
                code: 'ABC123',
                participantId: 'host',
                token: 'x'.repeat(24),
              };

      const result = await gateway[operation](payload, socket);

      expect(result).toMatchObject({
        ok: true,
        data: {
          snapshot: {
            participants: [
              { id: 'host', isOnline: true },
              { id: 'guest', isOnline: false },
            ],
          },
        },
      });
      expect(presence.connect).toHaveBeenCalledBefore(
        presence.onlineParticipantIds,
      );
    },
  );

  it('enriches room:sync with current presence', async () => {
    const { gateway, socket } = setup();
    socket.data.roomCode = 'ABC123';
    socket.data.participantId = 'host';

    expect(await gateway.sync(socket)).toMatchObject({
      ok: true,
      data: {
        participants: [
          { id: 'host', isOnline: true },
          { id: 'guest', isOnline: false },
        ],
      },
    });
  });
});

function setup() {
  const snapshot: RoomSnapshot = {
    code: 'ABC123',
    phase: 'lobby',
    config: {
      gameType: 'song-guess',
      totalRounds: 5,
      answerTimeSeconds: 30,
      startPercent: 20,
      autoNextRound: false,
      keepMusicFullTime: false,
      progressiveThumbnailReveal: false,
      comboStreakEnabled: true,
    },
    stateVersion: 1,
    serverTime: new Date().toISOString(),
    viewer: { id: 'host', name: 'Host', isHost: true },
    participants: [
      {
        id: 'host',
        name: 'Host',
        isHost: true,
        isOnline: false,
        score: 0,
        correctAnswers: 0,
        streak: 0,
      },
      {
        id: 'guest',
        name: 'Guest',
        isHost: false,
        isOnline: false,
        score: 0,
        correctAnswers: 0,
        streak: 0,
      },
    ],
    round: null,
    reveal: null,
  };
  const session = {
    ok: true as const,
    data: {
      code: 'ABC123',
      participantId: 'host',
      token: 'x'.repeat(24),
      snapshot,
    },
  };
  const rooms = {
    create: vi.fn().mockResolvedValue(session),
    resume: vi.fn().mockResolvedValue(session),
    snapshot: vi.fn().mockResolvedValue(snapshot),
  };
  const roomCommands = { join: vi.fn().mockResolvedValue(session) };
  const presence = {
    connect: vi.fn().mockResolvedValue(null),
    onlineParticipantIds: vi.fn().mockResolvedValue(new Set(['host'])),
  };
  const gateway = new GameGateway(
    rooms as unknown as RoomsService,
    roomCommands as unknown as RoomCommandRoutingService,
    {} as SongGuessCommandRoutingService,
    presence as unknown as PresenceService,
    {} as ChatService,
    {} as RoomSnapshotPublisher,
  );
  const socket = {
    id: 'socket-host',
    data: {} as { roomCode?: string; participantId?: string },
    join: vi.fn(),
    leave: vi.fn(),
  } as unknown as Socket;

  return { gateway, socket, presence };
}
