import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK } from "@/lib/test-bank";
import { mapTeacherQuestionForTest } from "@/lib/test-question-pool";
import {
  COMPREHENSIVE_EXAM_QUESTION_COUNT,
  selectComprehensiveExamQuestions,
  type ComprehensiveExamLevel,
  type ComprehensiveExamQuestion,
} from "@/lib/comprehensive-exam.rules";

const LEVELS: ComprehensiveExamLevel[] = ["easy", "medium", "hard"];

function getUnitFromLesson(lesson: string) {
  const match = /^([1-4])-/.exec(lesson);
  return match ? Number(match[1]) : 1;
}

/** Returns a balanced, randomized exam from built-in and teacher-added questions. */
export const getComprehensiveExamQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const pool: ComprehensiveExamQuestion[] = [
      ...EASY_BANK.map((question) => ({
        ...question,
        key: "easy:" + question.id,
        level: "easy" as const,
        unit: getUnitFromLesson(question.lesson),
      })),
      ...MEDIUM_BANK.map((question) => ({
        ...question,
        key: "medium:" + question.id,
        level: "medium" as const,
        unit: getUnitFromLesson(question.lesson),
      })),
      ...HARD_BANK.map((question) => ({
        ...question,
        key: "hard:" + question.id,
        level: "hard" as const,
        unit: getUnitFromLesson(question.lesson),
      })),
    ];

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    for (let page = 0; page < 100; page += 1) {
      const from = page * 1000;
      const { data, error } = await supabaseAdmin
        .from("teacher_questions")
        .select("id, unit, level, lesson, text, options, answer, diagrams")
        .in("level", LEVELS)
        .order("id", { ascending: true })
        .range(from, from + 999);

      if (error) throw new Error("تعذّر تحميل الأسئلة المضافة للامتحان الشامل.");

      for (const row of data ?? []) {
        const level = row.level as ComprehensiveExamLevel;
        const mapped = mapTeacherQuestionForTest({
          id: row.id,
          lesson: row.lesson,
          text: row.text,
          options: row.options as string[],
          answer: row.answer,
          diagrams: Array.isArray(row.diagrams) ? row.diagrams : [],
        });
        pool.push({
          ...mapped,
          key: level + ":" + mapped.id,
          level,
          unit: Number(row.unit),
        });
      }

      if (!data || data.length < 1000) break;
      if (page === 99) {
        throw new Error("عدد الأسئلة المضافة كبير جدًا. تعذّر تجهيز الامتحان الآن.");
      }
    }

    const questions = selectComprehensiveExamQuestions(
      pool,
      COMPREHENSIVE_EXAM_QUESTION_COUNT,
    );
    return { questions, totalAvailable: pool.length };
  });
