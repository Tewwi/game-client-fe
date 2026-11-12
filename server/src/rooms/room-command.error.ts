export class RoomCommandError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
