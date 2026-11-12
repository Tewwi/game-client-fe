import { countMatchedWords, isAnswerCorrect, type GuessSong } from './song.js';

export const BASE_POINTS = 800;
export const BONUS_POINTS = 800;
export const COMBO_THRESHOLD = 3;
export const COMBO_MULTIPLIER = 1.45;
export const ANSWER_GRACE_MS = 1_000;

export type ScoreAnswerInput = {
  answer: string;
  song: GuessSong;
  acceptedAt: Date;
  deadlineAt: Date;
  answerTimeMs: number;
  previousStreak: number;
  comboEnabled: boolean;
};

export type ScoreAnswerResult = {
  correct: boolean;
  points: number;
  matched: number;
  total: number;
  streak: number;
  comboApplied: boolean;
  acceptedDuringGrace: boolean;
};

export function isWithinAcceptanceWindow(
  acceptedAt: Date,
  deadlineAt: Date,
): boolean {
  return acceptedAt.getTime() <= deadlineAt.getTime() + ANSWER_GRACE_MS;
}

export function scoreAnswer(input: ScoreAnswerInput): ScoreAnswerResult {
  const correct = isAnswerCorrect(input.answer, input.song);
  const acceptedDuringGrace = input.acceptedAt > input.deadlineAt;
  const remainingMs = Math.max(
    0,
    input.deadlineAt.getTime() - input.acceptedAt.getTime(),
  );
  const timeFraction = Math.min(1, remainingMs / input.answerTimeMs);
  const streak = correct ? input.previousStreak + 1 : 0;
  const comboApplied =
    correct && input.comboEnabled && streak >= COMBO_THRESHOLD;
  const multiplier = comboApplied ? COMBO_MULTIPLIER : 1;
  const { matched, total } = countMatchedWords(input.answer, input.song);

  let points: number;
  if (correct) {
    const raw = acceptedDuringGrace
      ? BASE_POINTS
      : BASE_POINTS + Math.ceil(BONUS_POINTS * timeFraction);
    points = Math.round(raw * multiplier);
  } else if (acceptedDuringGrace) {
    points = 0;
  } else {
    const wordFraction = total === 0 ? 0 : matched / total;
    points = Math.ceil(BASE_POINTS * wordFraction * timeFraction);
  }

  return {
    correct,
    points,
    matched,
    total,
    streak,
    comboApplied,
    acceptedDuringGrace,
  };
}
