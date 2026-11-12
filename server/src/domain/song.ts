export type Song = {
  id: number;
  name: string;
  songName?: string;
  videoUrl: string;
  resourceUrl: string;
  playCount?: number;
  create_at?: string | Date;
};

export type GuessSong = Song & {
  normalizedTitle: string;
  normalizedName: string;
};

export function normalizeAnswer(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function toGuessSong(song: Song): GuessSong {
  return {
    ...song,
    normalizedTitle: normalizeAnswer(song.songName ?? song.name),
    normalizedName: normalizeAnswer(song.name),
  };
}

export function isAnswerCorrect(guess: string, song: GuessSong): boolean {
  const normalized = normalizeAnswer(guess);
  if (!normalized) return false;
  if (normalized === song.normalizedTitle) return true;

  return (
    normalized.includes(song.normalizedTitle) &&
    song.normalizedTitle.length / normalized.length >= 0.6
  );
}

export function countMatchedWords(
  guess: string,
  song: GuessSong,
): { matched: number; total: number } {
  const guessWords = new Set(normalizeAnswer(guess).split(' ').filter(Boolean));
  const nameWords = song.normalizedName.split(' ').filter(Boolean);
  const matched = nameWords.filter((word) => guessWords.has(word)).length;
  return { matched, total: nameWords.length };
}
