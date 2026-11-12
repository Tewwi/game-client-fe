import type { Song } from '../domain/song.js';

export type StoredSong = Song & {
  ranking?: number | null;
  playCount?: number;
  create_at?: string | Date;
};

export type SongSortField = 'create_at' | 'playCount' | 'id' | 'name';
export type SortDirection = 'asc' | 'desc';
