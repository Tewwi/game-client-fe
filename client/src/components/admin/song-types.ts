export type SongSortField = "create_at" | "playCount" | "id" | "name"
export type SortDirection = "asc" | "desc"
export type StoredSong = {
  id: number
  name: string
  ranking: number | null
  resourceUrl: string
  songName: string
  videoUrl: string
  playCount?: number
  create_at?: string | Date
}
