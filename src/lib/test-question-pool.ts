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

/** Builds the exact unit pool used by the level picker and the test itself. */
export function buildUnitTestPool(
  unit: number,
  builtIn: BankQuestion[],
  teacherQuestions: BankQuestion[] = [],
) {
  return [
    ...builtIn.filter((question) => question.lesson.startsWith(`${unit}-`)),
    ...teacherQuestions,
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
