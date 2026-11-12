export class FencedWriteError extends Error {
  constructor() {
    super('ROOM_LEASE_LOST');
  }
}
