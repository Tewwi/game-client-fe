import { randomUUID } from 'node:crypto';
import { MongoClient } from 'mongodb';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { command, connectClient, requireSuccess, sync } from './cluster/cluster-client.utils.js';
import type { RoomSnapshot } from '../src/contracts/types.js';

const origin = 'http://localhost:3001';
const token = process.env.ADMIN_TOKEN_SECRET;
if (!token) throw new Error('ADMIN_TOKEN_SECRET is required');
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const songs = (JSON.parse(await readFile(fileURLToPath(new URL('../data/songs.json', import.meta.url)), 'utf8')) as {
  data: Array<{ name: string; song_name?: string; videoUrl: string }>;
}).data;

async function waitForPhase(socket: Awaited<ReturnType<typeof connectClient>>, phase: string, timeoutMs = 20000): Promise<RoomSnapshot> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const snapshot = await sync(socket);
    if (snapshot.phase === phase) return snapshot;
    await Bun.sleep(250);
  }
  throw new Error(`Timed out waiting for ${phase}`);
}

const unauthorized = await fetch(`${origin}/api/catalog/songs`);
if (unauthorized.status !== 401) throw new Error(`Expected 401, got ${unauthorized.status}`);
const catalog = await fetch(`${origin}/api/catalog/songs?limit=1`, { headers });
if (!catalog.ok || !(await catalog.json() as { total: number }).total) throw new Error('Catalog unavailable');
const uniqueName = `Local smoke ${randomUUID()}`;
const newVideoId = randomUUID().replace(/-/g, '').slice(0, 11);
const add = await fetch(`${origin}/api/catalog/songs`, { method: 'POST', headers, body: JSON.stringify({ name: uniqueName, youtubeUrl: `https://youtu.be/${newVideoId}` }) });
if (add.status !== 201) throw new Error(`Admin add failed: ${add.status} ${await add.text()}`);
const duplicate = await fetch(`${origin}/api/catalog/songs`, { method: 'POST', headers, body: JSON.stringify({ name: uniqueName, youtubeUrl: `https://youtu.be/${newVideoId}` }) });
if (duplicate.status !== 409) throw new Error(`Expected duplicate 409, got ${duplicate.status}`);
const normalize = await fetch(`${origin}/api/catalog/songs/normalize`, { method: 'POST', headers, body: JSON.stringify({ threshold: 0 }) });
if (!normalize.ok || !(await normalize.json() as { ok: boolean }).ok) throw new Error('Normalize failed');

const host = await connectClient(origin);
let guest = await connectClient(origin);
try {
  const config = { gameType: 'song-guess', totalRounds: 5, answerTimeSeconds: 10, startPercent: 20, autoNextRound: false, keepMusicFullTime: false, progressiveThumbnailReveal: true, comboStreakEnabled: true };
  const created = requireSuccess(await command<{ code: string }>(host, 'room:create', { requestId: randomUUID(), name: 'Host Smoke', config }));
  const joined = requireSuccess(await command<{ code: string; participantId: string; token: string }>(guest, 'room:join', { requestId: randomUUID(), code: created.code, name: 'Guest Smoke' }));
  if (joined.code !== created.code) throw new Error('Join code mismatch');
  requireSuccess(await command(host, 'chat:send', { requestId: randomUUID(), text: 'hello from smoke test' }));
  guest.disconnect();
  guest = await connectClient(origin);
  requireSuccess(await command(guest, 'room:resume', { requestId: randomUUID(), code: created.code, participantId: joined.participantId, token: joined.token }));
  const history = requireSuccess(await command<Array<{ text: string }>>(guest, 'chat:history'));
  if (!history.some((message) => message.text === 'hello from smoke test')) throw new Error('Chat history missing after reconnect');
  requireSuccess(await command(host, 'song-guess:start', { requestId: randomUUID() }));
  let answered = false;
  for (let round = 0; round < config.totalRounds; round += 1) {
    const snapshot = await waitForPhase(guest, 'playing');
    if (!answered && snapshot.round) {
      const song = songs.find((entry) => entry.videoUrl === snapshot.round?.mediaUrl);
      if (song) {
        const answer = requireSuccess(await command<{ correct: boolean }>(guest, 'song-guess:answer', { requestId: randomUUID(), roundId: snapshot.round.id, roundRevision: snapshot.round.revision, answer: song.song_name ?? song.name }));
        if (!answer.correct) throw new Error('Correct song answer was rejected');
        answered = true;
      }
    }
    requireSuccess(await command(host, 'song-guess:skip', { requestId: randomUUID() }));
    await waitForPhase(host, 'roundReveal');
    requireSuccess(await command(host, 'song-guess:next', { requestId: randomUUID() }));
  }
  await waitForPhase(host, 'finished');
  if (!answered) throw new Error('No song answer was verified');
  console.log(`Smoke passed: admin, room ${created.code}, chat, reconnect, answer, five rounds`);
} finally {
  host.disconnect();
  guest.disconnect();
  if (process.env.MONGODB_URI) {
    const mongo = new MongoClient(process.env.MONGODB_URI);
    try {
      await mongo.connect();
      await mongo.db(process.env.MONGODB_DATABASE ?? 'uwu_song_guess').collection('songs').deleteOne({ name: uniqueName });
    } finally {
      await mongo.close();
    }
  }
}
