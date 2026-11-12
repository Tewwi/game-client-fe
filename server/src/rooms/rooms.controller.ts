import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoomsService } from './rooms.service.js';

@ApiTags('rooms')
@Controller('api/rooms')
export class RoomsController {
  constructor(private readonly rooms: RoomsService) {}

  @Get()
  @ApiOperation({ summary: 'List active song-guess rooms' })
  @ApiOkResponse()
  async list() {
    return { rooms: await this.rooms.list() };
  }

  @Get(':code')
  @ApiOperation({ summary: 'Get public room information' })
  async get(@Param('code') code: string) {
    const room = await this.rooms.publicRoom(code);
    if (!room) throw new NotFoundException('ROOM_NOT_FOUND');
    return { room };
  }
}
