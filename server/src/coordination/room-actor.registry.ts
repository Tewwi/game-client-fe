import { Injectable } from '@nestjs/common';

@Injectable()
export class RoomActorRegistry {
  private readonly queues = new Map<string, Promise<void>>();

  execute<T>(roomCode: string, command: () => Promise<T>): Promise<T> {
    const normalizedCode = roomCode.trim().toUpperCase();
    const previous = this.queues.get(normalizedCode) ?? Promise.resolve();
    const result = previous.then(command, command);
    const next = result.then(
      () => undefined,
      () => undefined,
    );
    this.queues.set(normalizedCode, next);
    void next.finally(() => {
      if (this.queues.get(normalizedCode) === next)
        this.queues.delete(normalizedCode);
    });
    return result;
  }

  size(): number {
    return this.queues.size;
  }
}
