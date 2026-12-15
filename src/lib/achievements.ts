// Certificate rules are evaluated as consecutive runs within each difficulty.
// Easy/medium certificates require consecutive perfect 10-question tests; hard certificates
// require five consecutive correct answers in hard tests, regardless of unit.
export type ResultRow = {
  difficulty: string;
  score: number;
  correct_count?: number;
  questions?: unknown;
  created_at?: string;
  unit?: string;
};
type Q = { selected?: unknown; answer?: unknown; options?: unknown };

export const EASY_LABEL = "المستوى السهل";
export const MEDIUM_LABEL = "المستوى المتوسط";
export const HARD_LABEL = "المستوى الصعب";
const TEST_SIZE = 10;

function isCorrect(q: Q | null | undefined): boolean {
  if (!q || !Number.isInteger(q.selected) || !Number.isInteger(q.answer)) return false;
  if (q.selected !== q.answer) return false;

  // New snapshots include the shuffled options. Validate the selected index
  // when that shape is available, while preserving older numeric snapshots.
  if (Array.isArray(q.options)) {
    return (
      q.options.length >= 2 &&
      q.options.length <= 4 &&
      Number(q.selected) >= 0 &&
      Number(q.selected) < q.options.length
    );
  }
  return true;
}

export function maxStreak(questions: unknown): number {
  const qs = Array.isArray(questions) ? (questions as Q[]) : [];
  let best = 0;
  let current = 0;
  for (const q of qs) {
    current = isCorrect(q) ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return best;
}

/** Count correct answers from the saved question snapshot, falling back to legacy totals. */
export function countCorrectAnswers(row: ResultRow): number {
  if (Array.isArray(row.questions) && row.questions.length > 0) {
    return (row.questions as Q[]).slice(0, TEST_SIZE).filter(isCorrect).length;
  }
  const legacyCount = Number(row.correct_count ?? row.score ?? 0);
  return Number.isFinite(legacyCount) ? Math.min(TEST_SIZE, Math.max(0, legacyCount)) : 0;
}

function isPerfectTest(row: ResultRow): boolean {
  if (Array.isArray(row.questions) && row.questions.length > 0) {
    const questions = row.questions as Q[];
    return questions.length === TEST_SIZE && questions.every(isCorrect);
  }
  // Older saved results may not contain the question snapshot. A score of 10
  // is still conclusive because every completed test contains exactly 10 questions.
  return Number(row.score) === TEST_SIZE && Number(row.correct_count ?? row.score) === TEST_SIZE;
}

function chronologicalRows(rows: ResultRow[]): ResultRow[] {
  const hasTimestamps = rows.every(
    (row) => typeof row.created_at === "string" && !Number.isNaN(Date.parse(row.created_at)),
  );
  return hasTimestamps
    ? [...rows].sort((a, b) => Date.parse(a.created_at!) - Date.parse(b.created_at!))
    : [...rows];
}

export function computeAchievements(rows: ResultRow[]) {
  let easyPerfect = 0;
  let mediumPerfect = 0;
  let easyStreak = 0;
  let mediumStreak = 0;
  let hardStreak = 0;
  let hardCorrectAnswers = 0;
  let correctAnswers = 0;
  let easyCerts = 0;
  let mediumCerts = 0;
  let legendaryCerts = 0;

  for (const row of chronologicalRows(rows)) {
    correctAnswers += countCorrectAnswers(row);

    if (row.difficulty === EASY_LABEL) {
      if (isPerfectTest(row)) {
        easyPerfect += 1;
        easyStreak += 1;
        if (easyStreak % 3 === 0) easyCerts += 1;
      } else {
        easyStreak = 0;
      }
      continue;
    }

    if (row.difficulty === MEDIUM_LABEL) {
      if (isPerfectTest(row)) {
        mediumPerfect += 1;
        mediumStreak += 1;
        if (mediumStreak % 2 === 0) mediumCerts += 1;
      } else {
        mediumStreak = 0;
      }
      continue;
    }

    if (row.difficulty !== HARD_LABEL) continue;

    if (Array.isArray(row.questions) && row.questions.length > 0) {
      for (const question of (row.questions as Q[]).slice(0, TEST_SIZE)) {
        if (isCorrect(question)) {
          hardCorrectAnswers += 1;
          hardStreak += 1;
          if (hardStreak % 5 === 0) legendaryCerts += 1;
        } else {
          hardStreak = 0;
        }
      }
    } else if (
      Number(row.score) === TEST_SIZE &&
      Number(row.correct_count ?? row.score) === TEST_SIZE
    ) {
      // A legacy 10/10 hard result proves all ten answers were correct.
      hardCorrectAnswers += TEST_SIZE;
      hardStreak += TEST_SIZE;
      legendaryCerts += Math.floor(hardStreak / 5) - Math.floor((hardStreak - TEST_SIZE) / 5);
    } else {
      // Without a question snapshot, the order of partial answers is unknown.
      hardStreak = 0;
    }
  }

  return {
    easyPerfect,
    mediumPerfect,
    easyStreak,
    mediumStreak,
    hardStreak,
    hardCorrectAnswers,
    correctAnswers,
    easyCerts,
    mediumCerts,
    legendaryCerts,
    totalCerts: easyCerts + mediumCerts + legendaryCerts,
  };
}

export const CERT_TEXT = {
  easy: {
    heading: "شهادة إتمام المستوى السهل",
    reason: "لتحقيق الدرجة الكاملة في ثلاثة اختبارات متتالية من المستوى السهل، بإجمالي 30 إجابة صحيحة.",
  },
  medium: {
    heading: "شهادة التميز في المستوى المتوسط",
    reason: "لتحقيق الدرجة الكاملة في اختبارين متتاليين من المستوى المتوسط، بإجمالي 20 إجابة صحيحة.",
  },
  hard: {
    heading: "شهادة التفوق في الرياضيات",
    reason: "للإجابة عن خمسة أسئلة متتالية من المستوى الصعب إجابة صحيحة، حتى إن كانت من وحدات دراسية مختلفة.",
  },
} as const;
export type CertKind = keyof typeof CERT_TEXT;
