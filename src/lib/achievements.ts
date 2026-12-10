// Certificate rules: every 3 perfect easy tests, every 2 perfect medium tests,
// and one legendary certificate for each 5 correct answers across completed tests.
export type ResultRow = {
  difficulty: string;
  score: number;
  correct_count?: number;
  questions?: unknown;
  created_at?: string;
};
type Q = { selected?: unknown; answer?: unknown };

export const EASY_LABEL = "المستوى السهل";
export const MEDIUM_LABEL = "المستوى المتوسط";
export const HARD_LABEL = "المستوى الصعب";

export function maxStreak(questions: unknown): number {
  const qs = Array.isArray(questions) ? (questions as Q[]) : [];
  let best = 0,
    cur = 0;
  for (const q of qs) {
    cur =
      q && q.selected !== undefined && q.answer !== undefined && q.selected === q.answer
        ? cur + 1
        : 0;
    best = Math.max(best, cur);
  }
  return best;
}

/** Count correct answers from the saved question snapshot, falling back to legacy result totals. */
export function countCorrectAnswers(row: ResultRow): number {
  if (Array.isArray(row.questions) && row.questions.length > 0) {
    return (row.questions as Q[]).filter(
      (q) => q && q.selected !== undefined && q.answer !== undefined && q.selected === q.answer,
    ).length;
  }
  return Math.max(0, Number(row.correct_count ?? row.score ?? 0));
}

export function computeAchievements(rows: ResultRow[]) {
  const easyPerfect = rows.filter((r) => r.difficulty === EASY_LABEL && r.score >= 10).length;
  const mediumPerfect = rows.filter((r) => r.difficulty === MEDIUM_LABEL && r.score >= 10).length;
  const correctAnswers = rows.reduce((total, row) => total + countCorrectAnswers(row), 0);
  const easyCerts = Math.floor(easyPerfect / 3);
  const mediumCerts = Math.floor(mediumPerfect / 2);
  const legendaryCerts = Math.floor(correctAnswers / 5);
  return {
    easyPerfect,
    mediumPerfect,
    correctAnswers,
    easyCerts,
    mediumCerts,
    legendaryCerts,
    totalCerts: easyCerts + mediumCerts + legendaryCerts,
  };
}

export const CERT_TEXT = {
  easy: {
    heading: "شهادة إتقان المستوى السهل",
    reason: "لإكمال 3 اختبارات سهلة بالدرجة النهائية 10 من 10",
  },
  medium: {
    heading: "شهادة التميز في المستوى المتوسط",
    reason: "لإكمال اختبارين متوسطين بالدرجة النهائية 10 من 10",
  },
  hard: {
    heading: "الشهادة الأسطورية الكبرى",
    reason: "لتحقيق كل 5 إجابات صحيحة في اختبارات Math Empire",
  },
} as const;
export type CertKind = keyof typeof CERT_TEXT;

const CERT_CODES: Record<CertKind, string> = {
  easy: "EASY",
  medium: "PRO",
  hard: "MYTH",
};

export function certificateNumber(kind: CertKind, serial: number): string {
  return `ME-${CERT_CODES[kind]}-${String(Math.max(1, serial)).padStart(5, "0")}`;
}
