import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module.js';
import { RoomsModule } from '../rooms/rooms.module.js';
import { SongGuessModule } from '../song-guess/song-guess.module.js';
import { GameGateway } from './game.gateway.js';
import { OutboxPublisherService } from './outbox-publisher.service.js';
import { PresenceService } from './presence.service.js';
import { RoomSnapshotPublisher } from './room-snapshot.publisher.js';

@Module({
  imports: [RoomsModule, ChatModule, SongGuessModule],
  providers: [
    GameGateway,
    PresenceService,
    RoomSnapshotPublisher,
    OutboxPublisherService,
  ],
})
export class RealtimeModule {}
