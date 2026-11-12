import { Module } from '@nestjs/common';
import { RoomsModule } from '../rooms/rooms.module.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [RoomsModule],
  providers: [ChatService],
  exports: [ChatService],
})
export class ChatModule {}
