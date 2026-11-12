import { Global, Module } from '@nestjs/common';
import { RoomActorRegistry } from './room-actor.registry.js';
import { RoomLeaseRepository } from './room-lease.repository.js';
import { RoomLeaseService } from './room-lease.service.js';
import { CommandRouterService } from './command-router.service.js';

@Global()
@Module({
  providers: [
    RoomActorRegistry,
    RoomLeaseRepository,
    RoomLeaseService,
    CommandRouterService,
  ],
  exports: [
    RoomActorRegistry,
    RoomLeaseRepository,
    RoomLeaseService,
    CommandRouterService,
  ],
})
export class CoordinationModule {}
