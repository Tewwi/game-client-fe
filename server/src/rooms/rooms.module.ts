import { Module } from '@nestjs/common';
import { RoomsController } from './rooms.controller.js';
import { RoomsService } from './rooms.service.js';
import { RoomCommandRoutingService } from './room-command-routing.service.js';

@Module({
  controllers: [RoomsController],
  providers: [RoomsService, RoomCommandRoutingService],
  exports: [RoomsService, RoomCommandRoutingService],
})
export class RoomsModule {}
