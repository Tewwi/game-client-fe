import { Module } from '@nestjs/common';
import { GifsController } from './gifs.controller.js';

@Module({ controllers: [GifsController] })
export class GifsModule {}
