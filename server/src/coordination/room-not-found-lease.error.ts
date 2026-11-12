export class RoomNotFoundLeaseError extends Error {
  constructor() {
    super('ROOM_NOT_FOUND');
  }
}
