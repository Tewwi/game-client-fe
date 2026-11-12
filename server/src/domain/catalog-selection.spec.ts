import { describe, expect, it } from 'vitest';
import { selectSongQueue, songPriority } from './catalog-selection.js';
import type { Song } from './song.js';

function createSong(id: number, playCount: number, createAt: string): Song {
  return {
    id,
    name: `Song ${id}`,
    videoUrl: `https://youtube.com/${id}`,
    resourceUrl: `https://img.youtube.com/${id}`,
    playCount,
    create_at: createAt,
  };
}

describe('catalog selection', () => {
  const now = new Date('2026-01-31T00:00:00.000Z');

  it('uses play count plus capped age', () => {
    expect(songPriority(createSong(1, 2, '2026-01-21'), now)).toBe(7);
    expect(songPriority(createSong(2, 2, '2020-01-01'), now)).toBe(17);
  });

  it('selects unplayed songs before played songs', () => {
    const songs = [
      createSong(1, 0, '2026-01-30'),
      createSong(2, 0, '2026-01-30'),
      createSong(3, 0, '2026-01-30'),
    ];
    const selected = selectSongQueue(songs, new Set([1]), 2, now, () => 0.5);
    expect(selected.map((song) => song.id)).not.toContain(1);
  });

  it('rejects a catalog smaller than the configured rounds', () => {
    expect(() =>
      selectSongQueue([createSong(1, 0, '2026-01-30')], new Set(), 2),
    ).toThrow('CATALOG_TOO_SMALL');
  });
});
