export type RoomLeaseToken = {
  roomCode: string;
  ownerInstanceId: string;
  ownerEpoch: number;
  leaseExpiresAt: Date;
};

export type LeaseAcquireResult =
  | {
      status: 'acquired';
      token: RoomLeaseToken;
      takeover: boolean;
    }
  | {
      status: 'unavailable';
      ownerInstanceId: string;
      leaseExpiresAt: Date;
    }
  | { status: 'room_not_found' };

export type RoomOwnerLookup =
  | {
      status: 'owned';
      ownerInstanceId: string;
      ownerEpoch: number;
      leaseExpiresAt: Date;
    }
  | { status: 'unowned' }
  | { status: 'room_not_found' };
