import QUESTIONS_JSON from "@/data/teacher-questions-599.json";
import type { BankQuestion } from "./test-bank";

type SourceQuestion = {
  sourceNumber: number;
  unit: number;
  level: "easy" | "medium" | "hard";
  lesson: string;
  text: string;
  options: string[];
  answer: number;
  diagrams: [];
};

const LESSON_ALIASES: Record<string, string> = {
  "2-2 مجموعة الأصفار الحقيقية لدوال كثيرات الحدود": "2-2 مجموعة أصفار المعادلات كثيرة الحدود",
  "2-3 دوال الكسور الجبرية النسبية": "2-3 الكسور الجبرية النسبية",
  "2-4 المجال المشترك وتساوي دوال الكسور الجبرية النسبية":
    "2-4 المجال والمدى وتساوي دوال الكسور الجبرية النسبية",
};

const sourceQuestions = QUESTIONS_JSON as SourceQuestion[];

function mapQuestion(question: SourceQuestion): BankQuestion {
  const lesson = LESSON_ALIASES[question.lesson] ?? question.lesson;
  if (!lesson.startsWith(`${question.unit}-`)) {
    throw new Error(`تصنيف الدرس غير متوافق مع الوحدة في السؤال رقم ${question.sourceNumber}.`);
  }
  return {
    // Separate stable IDs preserve repeated question text as separate questions.
    id: 100_000 + question.sourceNumber,
    lesson,
    text: question.text,
    options: question.options,
    answer: question.answer,
    diagrams: [],
  };
}

const mapped = sourceQuestions.map(mapQuestion);

export const ATTACHED_EASY = mapped.filter((question, index) => sourceQuestions[index]?.level === "easy");
export const ATTACHED_MEDIUM = mapped.filter((question, index) => sourceQuestions[index]?.level === "medium");
export const ATTACHED_HARD = mapped.filter((question, index) => sourceQuestions[index]?.level === "hard");
