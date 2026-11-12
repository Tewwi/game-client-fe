import { Module } from '@nestjs/common';
import { SongGuessCommandRoutingService } from './song-guess-command-routing.service.js';
import { SongGuessService } from './song-guess.service.js';
import { SongGuessTimerService } from './song-guess-timer.service.js';

@Module({
  providers: [
    SongGuessService,
    SongGuessCommandRoutingService,
    SongGuessTimerService,
  ],
  exports: [SongGuessService, SongGuessCommandRoutingService],
})
export class SongGuessModule {}
