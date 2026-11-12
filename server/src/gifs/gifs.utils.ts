import type { GifResult, GiphyGif } from './gifs.types.js';

export function normalizeGifQuery(value: string): string {
  return value.trim().toLocaleLowerCase('vi').slice(0, 100);
}

export function toGifResult(gif: GiphyGif): GifResult[] {
  const image =
    gif.images?.fixed_height_small ??
    gif.images?.fixed_width_small ??
    gif.images?.original;
  if (!gif.id || !image?.url || !isApprovedGifUrl(image.url)) return [];
  return [
    {
      id: gif.id,
      url: image.url,
      preview: image.url,
      width: parseGifDimension(image.width),
      height: parseGifDimension(image.height),
    },
  ];
}

export function isApprovedGifUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /(^|\.)giphy\.com$/i.test(url.hostname);
  } catch {
    return false;
  }
}

export function parseGifDimension(value: string | undefined): number {
  const parsed = Number.parseInt(value ?? '0', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 200;
}
