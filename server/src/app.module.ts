import { Module } from '@nestjs/common';
import { createObserveModule } from '@nestjs/observe';
import { ChatModule } from './chat/chat.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CoordinationModule } from './coordination/coordination.module.js';
import { environment } from './config/environment.js';
import { HealthModule } from './health/health.module.js';
import { GifsModule } from './gifs/gifs.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';
import { RoomsModule } from './rooms/rooms.module.js';
import { SecurityModule } from './security/security.module.js';
import { SongGuessModule } from './song-guess/song-guess.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();
const config = environment();

@Module({
  imports: [
    ObserveModule.forRoot({
      appKey: config.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: config.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'uwu-game-client-server',
    }),
    PersistenceModule,
    SecurityModule,
    CoordinationModule,
    RoomsModule,
    SongGuessModule,
    ChatModule,
    CatalogModule,
    RealtimeModule,
    GifsModule,
    HealthModule,
  ],
})
export class AppModule {}
