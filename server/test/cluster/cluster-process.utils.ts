import { spawn, type ChildProcess } from 'node:child_process';
import { createServer } from 'node:net';
import { resolve } from 'node:path';

export type ClusterProcess = {
  child: ChildProcess;
  url: string;
  log: () => string;
};

export async function freePort(): Promise<number> {
  const server = createServer();
  return new Promise((resolvePort, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('PORT_NOT_AVAILABLE'));
        return;
      }
      server.close(() => resolvePort(address.port));
    });
  });
}

export async function startClusterProcess(
  port: number,
  instanceId: string,
  mongoUri: string,
  databaseName: string,
  redisUrl: string,
): Promise<ClusterProcess> {
  const child = spawn(process.execPath, [resolve('dist/main.js')], {
    cwd: resolve('.'),
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      INSTANCE_ID: instanceId,
      MONGODB_URI: mongoUri,
      MONGODB_DATABASE: databaseName,
      REDIS_URL: redisUrl,
      CREDENTIAL_ENCRYPTION_KEY: 'cluster-test-only-encryption-key-32-chars',
      CORS_ORIGINS: 'http://localhost:3000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  const capture = (chunk: Buffer) => {
    output = (output + chunk.toString()).slice(-8_000);
  };
  child.stdout?.on('data', capture);
  child.stderr?.on('data', capture);
  const url = `http://127.0.0.1:${port}`;
  try {
    await waitForCondition(async () => {
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`APP_EXITED: ${output}`);
      }
      try {
        return (await fetch(`${url}/health/ready`)).ok;
      } catch {
        return false;
      }
    }, 20_000);
  } catch (error) {
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
    throw new Error(`APP_START_FAILED: ${String(error)} ${output}`);
  }
  return { child, url, log: () => output };
}

export async function stopClusterProcess(
  processHandle: ClusterProcess | undefined,
): Promise<void> {
  if (
    !processHandle ||
    processHandle.child.exitCode !== null ||
    processHandle.child.signalCode !== null
  )
    return;
  const child = processHandle.child;
  const exited = new Promise<void>((resolveExit) =>
    child.once('exit', () => resolveExit()),
  );
  child.kill('SIGKILL');
  await exited;
}

export async function waitForCondition(
  predicate: () => Promise<boolean>,
  timeoutMs = 30_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) return;
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 100));
  }
  throw new Error(`CONDITION_TIMEOUT after ${timeoutMs} ms`);
}
