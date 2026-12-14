import type { BankQuestion } from "@/lib/test-bank";
import { deduplicateBankQuestions } from "@/lib/test-question-pool";

export const COMPREHENSIVE_EXAM_QUESTION_COUNT = 24;
export const COMPREHENSIVE_EXAM_DURATION_SECONDS = 30 * 60;

export type ComprehensiveExamLevel = "easy" | "medium" | "hard";

export type ComprehensiveExamQuestion = BankQuestion & {
  key: string;
  level: ComprehensiveExamLevel;
  unit: number;
};

const LEVEL_ORDER: ComprehensiveExamLevel[] = ["easy", "medium", "hard"];

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}

/** Selects an even mix of levels, gives each unit a chance to appear, then shuffles options. */
export function selectComprehensiveExamQuestions(
  pool: ComprehensiveExamQuestion[],
  count = COMPREHENSIVE_EXAM_QUESTION_COUNT,
  random: () => number = Math.random,
): ComprehensiveExamQuestion[] {
  const unique = deduplicateBankQuestions(
    [...new Map(pool.map((question) => [question.key, question])).values()],
  );
  if (unique.length < count) {
    throw new Error("عدد الأسئلة المتاحة أقل من العدد المطلوب للامتحان الشامل.");
  }

  const selected: ComprehensiveExamQuestion[] = [];
  const selectedKeys = new Set<string>();

  for (const level of LEVEL_ORDER) {
    const candidates = shuffle(
      unique.filter((question) => question.level === level),
      random,
    );
    const target = Math.min(8, candidates.length);
    let levelCount = 0;

    for (const unit of [1, 2, 3, 4]) {
      if (levelCount >= target) break;
      const question = candidates.find(
        (candidate) => candidate.unit === unit && !selectedKeys.has(candidate.key),
      );
      if (question) {
        selected.push(question);
        selectedKeys.add(question.key);
        levelCount += 1;
      }
    }

    for (const question of candidates) {
      if (levelCount >= target) break;
      if (selectedKeys.has(question.key)) continue;
      selected.push(question);
      selectedKeys.add(question.key);
      levelCount += 1;
    }
  }

  if (selected.length < count) {
    const remaining = shuffle(
      unique.filter((question) => !selectedKeys.has(question.key)),
      random,
    );
    selected.push(...remaining.slice(0, count - selected.length));
  }

  if (selected.length < count) {
    throw new Error("تعذّر تجهيز عدد الأسئلة الكامل للامتحان الشامل.");
  }

  return shuffle(selected.slice(0, count), random).map((question) => {
    const optionOrder = shuffle(
      question.options.map((_, index) => index),
      random,
    );
    return {
      ...question,
      options: optionOrder.map((index) => question.options[index] ?? ""),
      answer: optionOrder.indexOf(question.answer),
    };
  });
}

export function scoreComprehensiveExam(
  questions: ComprehensiveExamQuestion[],
  answers: Record<string, number>,
) {
  let correct = 0;
  let incorrect = 0;
  let unanswered = 0;

  for (const question of questions) {
    const selected = answers[question.key];
    if (selected === undefined) unanswered += 1;
    else if (selected === question.answer) correct += 1;
    else incorrect += 1;
  }

  return {
    correct,
    incorrect,
    unanswered,
    total: questions.length,
    percentage: questions.length ? Math.round((correct / questions.length) * 100) : 0,
  };
}
