import { describe, expect, it } from 'vitest';
import { scoreAnswer } from './scoring.js';
import { toGuessSong } from './song.js';

const song = toGuessSong({
  id: 1,
  name: 'Có Chàng Trai Viết Lên Cây - Phan Mạnh Quỳnh',
  songName: 'Có Chàng Trai Viết Lên Cây',
  videoUrl: 'https://youtube.com/watch?v=test',
  resourceUrl: 'https://img.youtube.com/vi/test/hqdefault.jpg',
});

function score(overrides: Partial<Parameters<typeof scoreAnswer>[0]> = {}) {
  return scoreAnswer({
    answer: 'Co chang trai viet len cay',
    song,
    acceptedAt: new Date('2026-01-01T00:00:05.000Z'),
    deadlineAt: new Date('2026-01-01T00:00:10.000Z'),
    answerTimeMs: 10_000,
    previousStreak: 0,
    comboEnabled: true,
    ...overrides,
  });
}

describe('scoreAnswer', () => {
  it('normalizes Vietnamese and gives time bonus', () => {
    expect(score()).toMatchObject({ correct: true, points: 1200, streak: 1 });
  });

  it('applies combo from the third consecutive correct answer', () => {
    expect(score({ previousStreak: 2 })).toMatchObject({
      points: 1740,
      streak: 3,
      comboApplied: true,
    });
  });

  it('accepts a correct answer in grace without speed bonus', () => {
    expect(
      score({ acceptedAt: new Date('2026-01-01T00:00:10.800Z') }),
    ).toMatchObject({
      correct: true,
      points: 800,
      acceptedDuringGrace: true,
    });
  });

  it('does not give partial points to a wrong answer in grace', () => {
    expect(
      score({
        answer: 'Phan Manh Quynh',
        acceptedAt: new Date('2026-01-01T00:00:10.500Z'),
      }),
    ).toMatchObject({ correct: false, points: 0 });
  });
});
