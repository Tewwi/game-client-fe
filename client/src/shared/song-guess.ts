import type { Song } from "./types"

/**
 * Normalize a Vietnamese song answer for comparison:
 * - trim + lowercase
 * - strip Vietnamese diacritics
 * - collapse whitespace
 * - remove common punctuation
 */
export function normalizeAnswer(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export type GuessSong = Song & {
  normalizedTitle: string
  /** Normalized full display name — used for partial-credit word matching. */
  normalizedName: string
}

export function toGuessSong(song: Song): GuessSong {
  return {
    ...song,
    // Prefer the dedicated song_name field when present; fall back to the full name.
    normalizedTitle: normalizeAnswer(song.songName ?? song.name),
    normalizedName: normalizeAnswer(song.name),
  }
}

export function isAnswerCorrect(guess: string, song: GuessSong) {
  const normalized = normalizeAnswer(guess)
  if (!normalized) return false
  if (normalized === song.normalizedTitle) return true

  // Accept answers that fully contain the title (e.g. extra words around it)
  // but require the title to be a meaningful chunk (>= 60% of guess length).
  if (
    normalized.includes(song.normalizedTitle) &&
    song.normalizedTitle.length / normalized.length >= 0.6
  ) {
    return true
  }

  return false
}

/**
 * Correct answers earn a fixed base score; answering quickly adds a time bonus
 * of up to BONUS_POINTS on top (linear in the remaining time fraction).
 */
export const BASE_POINTS = 800
export const BONUS_POINTS = 800

export function computePoints(remainingMs: number, answerTimeMs: number) {
  const fraction = Math.max(0, Math.min(1, remainingMs / answerTimeMs))
  return BASE_POINTS + Math.ceil(BONUS_POINTS * fraction)
}

/** Consecutive correct answers needed before the combo multiplier kicks in. */
export const COMBO_STREAK_THRESHOLD = 3
export const COMBO_MULTIPLIER = 1.45

/**
 * Combo multiplier for a streak that already counts the current answer.
 * 1 below the threshold, 1.45 from the 3rd consecutive correct answer on.
 */
export function comboMultiplierFor(streak: number) {
  return streak >= COMBO_STREAK_THRESHOLD ? COMBO_MULTIPLIER : 1
}

/** Correct-answer points with the combo multiplier applied. */
export function computeComboPoints(remainingMs: number, answerTimeMs: number, streak: number) {
  return Math.round(computePoints(remainingMs, answerTimeMs) * comboMultiplierFor(streak))
}

/**
 * Count how many words of the song appear in the guess.
 * Word matching runs against the full display name (normalizedName), so words
 * from the artist part also earn partial credit when the guess includes them.
 * Used for partial credit: each matched word earns a share of the points.
 */
export function countMatchedWords(guess: string, song: GuessSong) {
  const normalized = normalizeAnswer(guess)
  const guessWords = new Set(normalized.split(" ").filter(Boolean))
  const nameWords = song.normalizedName.split(" ").filter(Boolean)
  if (nameWords.length === 0) return { matched: 0, total: 0 }

  let matched = 0
  for (const word of nameWords) {
    if (guessWords.has(word)) matched += 1
  }
  return { matched, total: nameWords.length }
}
