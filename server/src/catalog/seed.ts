import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import type { StoredSong } from './catalog.types.js';

type RawSong = { id: number; name: string; song_name?: string; videoUrl: string; resourceUrl: string; ranking?: number };

const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is required');
const path = fileURLToPath(new URL('../../data/songs.json', import.meta.url));
const source = JSON.parse(await readFile(path, 'utf8')) as { data: RawSong[] };
const client = new MongoClient(uri);
try {
  await client.connect();
  const collection = client.db(process.env.MONGODB_DATABASE ?? 'uwu_song_guess').collection<StoredSong>('songs');
  await collection.createIndex({ id: 1 }, { unique: true });
  const result = await collection.bulkWrite(source.data.map((song) => ({
    updateOne: {
      filter: { id: song.id },
      update: { $set: {
        id: song.id, name: song.name, songName: song.song_name ?? song.name,
        videoUrl: song.videoUrl, resourceUrl: song.resourceUrl, ranking: song.ranking ?? null,
      }, $setOnInsert: { playCount: 0, create_at: new Date().toISOString() } },
      upsert: true,
    },
  })), { ordered: false });
  console.log(`Seeded ${source.data.length} songs (${result.upsertedCount} new)`);
} finally {
  await client.close();
}
