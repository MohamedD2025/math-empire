// Certificate rules: every 3 perfect easy tests, every 2 perfect medium tests,
// and any hard test containing 5 consecutive correct answers.
export type ResultRow = {
  difficulty: string;
  score: number;
  questions?: unknown;
  created_at?: string;
};
type Q = { selected?: number; answer: number };

export const EASY_LABEL = "المستوى السهل";
export const MEDIUM_LABEL = "المستوى المتوسط";
export const HARD_LABEL = "المستوى الصعب";

export function maxStreak(questions: unknown): number {
  const qs = Array.isArray(questions) ? (questions as Q[]) : [];
  let best = 0,
    cur = 0;
  for (const q of qs) {
    cur = q && q.selected === q.answer ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
}

export function computeAchievements(rows: ResultRow[]) {
  const easyPerfect = rows.filter((r) => r.difficulty === EASY_LABEL && r.score >= 10).length;
  const mediumPerfect = rows.filter((r) => r.difficulty === MEDIUM_LABEL && r.score >= 10).length;
  const hardStreaks = rows.filter(
    (r) => r.difficulty === HARD_LABEL && maxStreak(r.questions) >= 5,
  ).length;
  return {
    easyPerfect,
    mediumPerfect,
    hardStreaks,
    easyCerts: Math.floor(easyPerfect / 3),
    mediumCerts: Math.floor(mediumPerfect / 2),
    hardCerts: hardStreaks,
  };
}

export const CERT_TEXT = {
  easy: {
    heading: "شهادة إتقان المستوى السهل",
    reason: "لإكمال 3 اختبارات سهلة بالدرجة النهائية 10 من 10",
  },
  medium: {
    heading: "شهادة إتقان المستوى المتوسط",
    reason: "لإكمال اختبارين متوسطين بالدرجة النهائية 10 من 10",
  },
  hard: { heading: "شهادة عبقري المستوى الصعب", reason: "لحل 5 أسئلة صعبة متتالية بشكل صحيح" },
} as const;
export type CertKind = keyof typeof CERT_TEXT;
