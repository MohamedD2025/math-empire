import type { BankQuestion } from "./test-bank";
import { QuestionDiagramSchema } from "./question-diagrams";

export type TeacherQuestionTestRow = {
  id: number | string;
  lesson: string;
  text: string;
  options: string[];
  answer: number;
  diagrams?: unknown;
};

/** Normalize harmless formatting differences without changing mathematical meaning. */
export function normalizeQuestionText(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\x60^]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[\u064B-\u065F\u0670ـ\u200e\u200f]/g, "")
    .replace(/[─—–_]{3,}/g, "")
    .replace(/[،,.;:!?؟]/g, "")
    .replace(/\s+/g, "")
    .trim();
}

function isUsableQuestion(question: BankQuestion): boolean {
  if (
    !Number.isSafeInteger(question.id) ||
    typeof question.lesson !== "string" ||
    !question.lesson.trim() ||
    typeof question.text !== "string" ||
    !normalizeQuestionText(question.text) ||
    !Array.isArray(question.options) ||
    question.options.length < 2 ||
    !Number.isInteger(question.answer) ||
    question.answer < 0 ||
    question.answer >= question.options.length
  ) {
    return false;
  }

  const normalizedOptions = question.options.map((option) =>
    typeof option === "string" ? normalizeQuestionText(option) : "",
  );

  return (
    normalizedOptions.every(Boolean) &&
    new Set(normalizedOptions).size === normalizedOptions.length
  );
}

function questionQuality(question: BankQuestion): number {
  return (question.diagrams && question.diagrams.length > 0 ? 100 : 0) +
    (question.options.length === 4 ? 10 : 0);
}

/** Removes repeated prompts and malformed questions, preferring a version with a diagram. */
export function deduplicateBankQuestions<T extends BankQuestion>(questions: T[]): T[] {
  const unique = new Map<string, T>();

  for (const question of questions) {
    if (!isUsableQuestion(question)) continue;

    const key = normalizeQuestionText(question.text);
    const existing = unique.get(key);
    if (!existing || questionQuality(question) > questionQuality(existing)) {
      unique.set(key, question);
    }
  }

  return [...unique.values()];
}

function shuffleWithRandom<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const value = random();
    const target = Math.min(index, Math.max(0, Math.floor(value * (index + 1))));
    [result[index], result[target]] = [result[target]!, result[index]!];
  }
  return result;
}

/** Selects a lesson-balanced sample while avoiding the most recent question IDs. */
export function selectDiverseQuestions<T extends BankQuestion>(
  questions: T[],
  count: number,
  recentIds: number[] = [],
  random: () => number = Math.random,
): T[] {
  const unique = deduplicateBankQuestions(questions);
  if (!Number.isInteger(count) || count < 1 || unique.length < count) {
    throw new Error("عدد الأسئلة السليمة والمتاحة أقل من العدد المطلوب للاختبار.");
  }

  const recentOrder = [...new Set(recentIds)].slice(-unique.length);
  const excluded = new Set(recentOrder);
  let candidates = unique.filter((question) => !excluded.has(question.id));

  // Relax the oldest exclusions first only when needed to fill the requested test.
  for (const oldId of recentOrder) {
    if (candidates.length >= count) break;
    excluded.delete(oldId);
    candidates = unique.filter((question) => !excluded.has(question.id));
  }

  if (candidates.length < count) candidates = unique;

  const lessonGroups = new Map<string, T[]>();
  for (const question of shuffleWithRandom(candidates, random)) {
    const group = lessonGroups.get(question.lesson) ?? [];
    group.push(question);
    lessonGroups.set(question.lesson, group);
  }

  const groups = shuffleWithRandom([...lessonGroups.values()], random).map((group) =>
    shuffleWithRandom(group, random),
  );
  const selected: T[] = [];

  while (selected.length < count) {
    let added = false;
    for (const group of groups) {
      const question = group.pop();
      if (!question) continue;
      selected.push(question);
      added = true;
      if (selected.length === count) break;
    }
    if (!added) break;
  }

  if (selected.length !== count) {
    throw new Error("تعذّر تجهيز مجموعة أسئلة متنوعة وكاملة.");
  }

  return shuffleWithRandom(selected, random);
}

/** Converts a persisted teacher question to the same ID and shape used by test attempts. */
export function mapTeacherQuestionForTest(question: TeacherQuestionTestRow): BankQuestion {
  const databaseId = Number(question.id);
  if (!Number.isSafeInteger(databaseId) || databaseId === 0) {
    throw new Error("يوجد سؤال مضاف بمعرّف غير صالح. راجع بنك أسئلة المدرس.");
  }
  return {
    id: -Math.abs(databaseId),
    lesson: question.lesson,
    text: question.text,
    options: question.options,
    answer: question.answer,
    diagrams: Array.isArray(question.diagrams)
      ? question.diagrams.flatMap((diagram) => {
          const parsed = QuestionDiagramSchema.safeParse(diagram);
          return parsed.success ? [parsed.data] : [];
        })
      : [],
  };
}

/** Builds the exact unit pool used by the level picker and the test itself. */
export function buildUnitTestPool(
  unit: number,
  builtIn: BankQuestion[],
  teacherQuestions: BankQuestion[] = [],
) {
  const unitQuestions = builtIn.filter((question) => question.lesson.startsWith(String(unit) + "-"));
  return deduplicateBankQuestions([...unitQuestions, ...teacherQuestions]);
}

/** Returns only the requested questions, preserving the attempt's order. */
export function selectAttemptQuestions(
  ids: number[],
  builtInQuestions: BankQuestion[],
  teacherQuestions: BankQuestion[],
): BankQuestion[] {
  const byId = new Map(
    [...builtInQuestions, ...teacherQuestions].map((question) => [question.id, question]),
  );
  return ids.flatMap((id) => {
    const question = byId.get(id);
    return question ? [question] : [];
  });
}
