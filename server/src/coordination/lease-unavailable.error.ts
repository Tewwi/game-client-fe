export class LeaseUnavailableError extends Error {
  constructor(
    readonly currentOwnerId: string,
    readonly leaseExpiresAt: Date,
  ) {
    super('ROOM_OWNED_BY_ANOTHER_INSTANCE');
  }
}
