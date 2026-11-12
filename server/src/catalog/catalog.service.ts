import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import type { Filter, Sort } from 'mongodb';
import { MongoService } from '../persistence/mongo.service.js';
import { COLLECTIONS } from '../persistence/collections.js';
import { escapeRegex, youtubeId } from './catalog.utils.js';
import type { StoredSong, SongSortField, SortDirection } from './catalog.types.js';

@Injectable()
export class CatalogService {
  constructor(private readonly mongo: MongoService) {}

  async list(input: { page: number; limit: number; search?: string; sortBy: SongSortField; order: SortDirection }) {
    const collection = this.mongo.collection<StoredSong>(COLLECTIONS.songs);
    const filter: Filter<StoredSong> = input.search
      ? { $or: [
          { name: { $regex: escapeRegex(input.search), $options: 'i' } },
          { songName: { $regex: escapeRegex(input.search), $options: 'i' } },
        ] }
      : {};
    const sort: Sort = input.sortBy === 'id'
      ? { id: input.order === 'asc' ? 1 : -1 }
      : { [input.sortBy]: input.order === 'asc' ? 1 : -1, id: -1 };
    const [total, songs] = await Promise.all([
      collection.countDocuments(filter),
      collection.find(filter).sort(sort).skip((input.page - 1) * input.limit).limit(input.limit).toArray(),
    ]);
    return { ok: true, songs, total, ...input, totalPages: Math.max(1, Math.ceil(total / input.limit)) };
  }

  async add(input: { name: string; songName?: string; youtubeUrl: string }) {
    const collection = this.mongo.collection<StoredSong>(COLLECTIONS.songs);
    const id = youtubeId(input.youtubeUrl);
    if (!id) throw new BadRequestException('Invalid YouTube URL');
    const name = input.name.trim();
    const songName = input.songName?.trim() || name;
    const duplicate = await collection.findOne({ $or: [
      { name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' } },
      { songName: { $regex: `^${escapeRegex(songName)}$`, $options: 'i' } },
      { videoUrl: { $regex: escapeRegex(id), $options: 'i' } },
    ] });
    if (duplicate) throw new ConflictException({ ok: false, error: 'duplicate', message: 'Bài hát hoặc YouTube ID đã tồn tại', existing: duplicate });
    const max = await collection.find({}, { projection: { id: 1 } }).sort({ id: -1 }).limit(1).next();
    const min = await collection.find({ playCount: { $gte: 0 } }, { projection: { playCount: 1 } }).sort({ playCount: 1 }).limit(1).next();
    const song: StoredSong = {
      id: (max?.id ?? 0) + 1,
      name,
      songName,
      videoUrl: `https://www.youtube.com/embed/${id}`,
      resourceUrl: `https://img.youtube.com/vi/${id}/sddefault.jpg`,
      ranking: null,
      playCount: min?.playCount ?? 0,
      create_at: new Date().toISOString(),
    };
    await collection.insertOne(song);
    return { ok: true, song };
  }

  async normalize(threshold: number) {
    const collection = this.mongo.collection<StoredSong>(COLLECTIONS.songs);
    const min = await collection.find({ playCount: { $gte: 0 } }, { projection: { playCount: 1 } }).sort({ playCount: 1 }).limit(1).next();
    const minPlayCount = min?.playCount ?? 0;
    if (minPlayCount <= threshold) return { ok: true, normalized: false, minPlayCount, songsUpdated: 0, message: 'Không cần chuẩn hóa' };
    const result = await collection.updateMany({ playCount: { $gte: 0 } }, { $inc: { playCount: -minPlayCount } });
    return { ok: true, normalized: true, minPlayCount, songsUpdated: result.modifiedCount, message: `Đã chuẩn hóa ${result.modifiedCount} bài hát` };
  }

  async status() {
    return { ok: true, source: 'mongo', songCount: await this.mongo.collection<StoredSong>(COLLECTIONS.songs).countDocuments() };
  }
}
