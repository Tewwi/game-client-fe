export function presenceKey(roomCode: string, participantId: string): string {
  return `sg:v1:presence:${roomCode.toUpperCase()}:${participantId}`;
}
