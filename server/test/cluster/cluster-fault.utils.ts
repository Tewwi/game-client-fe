import { TcpFaultProxy } from './TcpFaultProxy.js';

export async function proxyRedisUrl(url: string): Promise<{
  url: string;
  proxy: TcpFaultProxy;
}> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'redis:' && parsed.protocol !== 'rediss:') {
    throw new Error('TEST_REDIS_URL must use redis:// or rediss://');
  }
  const proxy = new TcpFaultProxy(parsed.hostname, Number(parsed.port || 6379));
  parsed.hostname = '127.0.0.1';
  parsed.port = String(await proxy.start());
  return { url: parsed.toString(), proxy };
}

export async function proxyMongoUrl(uri: string): Promise<{
  uri: string;
  proxy: TcpFaultProxy;
} | null> {
  if (!uri.startsWith('mongodb://')) return null;
  const parsed = new URL(uri);
  if (parsed.host.includes(',')) return null;
  const proxy = new TcpFaultProxy(
    parsed.hostname,
    Number(parsed.port || 27017),
  );
  parsed.hostname = '127.0.0.1';
  parsed.port = String(await proxy.start());
  parsed.searchParams.set('directConnection', 'true');
  return { uri: parsed.toString(), proxy };
}
