import { connect, createServer, type Socket } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { TcpFaultProxy } from './TcpFaultProxy.js';

describe('TcpFaultProxy', () => {
  const server = createServer((socket) => socket.pipe(socket));
  let proxy: TcpFaultProxy | undefined;

  afterAll(async () => {
    await proxy?.close();
    if (server.listening) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('cuts existing connections and accepts new ones after recovery', async () => {
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('NO_PORT');
    proxy = new TcpFaultProxy('127.0.0.1', address.port);
    const proxyPort = await proxy.start();
    const socket = await openSocket(proxyPort);
    expect(await roundTrip(socket, 'hello')).toBe('hello');

    const disconnected = new Promise<void>((resolve) =>
      socket.once('close', () => resolve()),
    );
    proxy.block();
    await disconnected;
    proxy.restore();
    const restored = await openSocket(proxyPort);
    expect(await roundTrip(restored, 'again')).toBe('again');
    restored.destroy();
  });
});

function openSocket(port: number): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => resolve(socket));
    socket.once('error', reject);
  });
}

function roundTrip(socket: Socket, value: string): Promise<string> {
  return new Promise((resolve) => {
    socket.once('data', (chunk) => resolve(chunk.toString()));
    socket.write(value);
  });
}
