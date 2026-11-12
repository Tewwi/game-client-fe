import { createServer, connect, type Server, type Socket } from 'node:net';

export class TcpFaultProxy {
  private server: Server | undefined;
  private readonly sockets = new Set<Socket>();
  private blocked = false;
  private port = 0;

  constructor(
    private readonly targetHost: string,
    private readonly targetPort: number,
  ) {}

  async start(): Promise<number> {
    this.server = createServer((incoming) => {
      if (this.blocked) {
        incoming.destroy();
        return;
      }
      const outgoing = connect(this.targetPort, this.targetHost);
      this.sockets.add(incoming);
      this.sockets.add(outgoing);
      incoming.on('error', () => outgoing.destroy());
      outgoing.on('error', () => incoming.destroy());
      incoming.on('close', () => {
        this.sockets.delete(incoming);
        outgoing.destroy();
      });
      outgoing.on('close', () => {
        this.sockets.delete(outgoing);
        incoming.destroy();
      });
      incoming.pipe(outgoing).pipe(incoming);
    });
    await new Promise<void>((resolveStart, reject) => {
      this.server!.once('error', reject);
      this.server!.listen(0, '127.0.0.1', resolveStart);
    });
    const address = this.server.address();
    if (!address || typeof address === 'string')
      throw new Error('PROXY_PORT_MISSING');
    this.port = address.port;
    return this.port;
  }

  block(): void {
    this.blocked = true;
    for (const socket of this.sockets) socket.destroy();
    this.sockets.clear();
  }

  restore(): void {
    this.blocked = false;
  }

  async close(): Promise<void> {
    this.block();
    if (!this.server) return;
    await new Promise<void>((resolveClose) =>
      this.server!.close(() => resolveClose()),
    );
    this.server = undefined;
  }
}
