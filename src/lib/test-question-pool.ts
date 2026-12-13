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

function normalizeQuestionPart(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\\u064B-\\u065F\\u0670\\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\\p{L}\\p{N}]+/gu, "");
}

function questionKey(question: Pick<BankQuestion, "text" | "options">): string {
  return (
    normalizeQuestionPart(question.text) +
    "::" +
    question.options.map(normalizeQuestionPart).sort().join("|")
  );
}

/** Builds the exact unit pool used by the level picker and the test itself. */
export function buildUnitTestPool(
  unit: number,
  builtIn: BankQuestion[],
  teacherQuestions: BankQuestion[] = [],
) {
  // Prefer the saved teacher row for a question that also exists in the built-in
  // bank. This lets ZIP imports enrich an existing question with its diagrams
  // without showing that same question twice in a test.
  const uniqueTeacherQuestions = new Map<string, BankQuestion>();
  for (const question of teacherQuestions) {
    const key = questionKey(question);
    const previous = uniqueTeacherQuestions.get(key);
    const previousImages = previous?.diagrams?.length ?? 0;
    const currentImages = question.diagrams?.length ?? 0;
    if (!previous || currentImages > previousImages) uniqueTeacherQuestions.set(key, question);
  }
  const teacherKeys = new Set(uniqueTeacherQuestions.keys());
  return [
    ...builtIn.filter(
      (question) =>
        question.lesson.startsWith(`${unit}-`) && !teacherKeys.has(questionKey(question)),
    ),
    ...uniqueTeacherQuestions.values(),
  ];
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
