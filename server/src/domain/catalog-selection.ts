import type { Song } from './song.js';

const MAX_AGE_DAYS = 30;
const MILLISECONDS_PER_DAY = 86_400_000;

export function songPriority(song: Song, now: Date): number {
  const createdAt = song.create_at ? new Date(song.create_at) : null;
  const validCreatedAt = createdAt && Number.isFinite(createdAt.getTime());
  const ageDays = validCreatedAt
    ? Math.max(0, (now.getTime() - createdAt.getTime()) / MILLISECONDS_PER_DAY)
    : MAX_AGE_DAYS;

  return (song.playCount ?? 0) + 0.5 * Math.min(ageDays, MAX_AGE_DAYS);
}

export function selectSongQueue(
  songs: Song[],
  playedSongIds: ReadonlySet<number>,
  count: number,
  now = new Date(),
  random: () => number = Math.random,
): Song[] {
  if (songs.length < count) throw new Error('CATALOG_TOO_SMALL');

  const uniqueSongs = [
    ...new Map(songs.map((song) => [song.id, song])).values(),
  ];
  if (uniqueSongs.length < count) throw new Error('CATALOG_TOO_SMALL');

  const unplayed = uniqueSongs.filter((song) => !playedSongIds.has(song.id));
  const played = uniqueSongs.filter((song) => playedSongIds.has(song.id));
  const ordered = [...orderByPriority(unplayed, now, random)];

  if (ordered.length < count) {
    ordered.push(...orderByPriority(played, now, random));
  }

  return ordered.slice(0, count);
}

function orderByPriority(
  songs: Song[],
  now: Date,
  random: () => number,
): Song[] {
  const buckets = new Map<number, Song[]>();
  for (const song of songs) {
    const bucket = Math.round(songPriority(song, now));
    const entries = buckets.get(bucket) ?? [];
    entries.push(song);
    buckets.set(bucket, entries);
  }

  return [...buckets.entries()]
    .sort(([left], [right]) => left - right)
    .flatMap(([, entries]) => shuffle(entries, random));
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}
