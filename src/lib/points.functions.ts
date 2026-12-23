import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK } from "@/lib/test-bank";
import {
  buildUnitTestPool,
  mapTeacherQuestionForTest,
  selectAttemptQuestions,
} from "@/lib/test-question-pool";
import { applyWrongAnswerPenalty } from "@/lib/point-rules";

const BANKS = { easy: EASY_BANK, medium: MEDIUM_BANK, hard: HARD_BANK } as const;
const POINTS = { easy: 3, medium: 4, hard: 7 } as const;
/**
 * Resolve only the ids in an active attempt. Built-in questions are already in
 * memory; teacher questions are fetched by their exact database ids, never by
 * loading every question for the difficulty on each submitted answer.
 */
async function questionsForIds(level: keyof typeof BANKS, ids: number[]) {
  const builtInQuestions = BANKS[level].filter((question) => ids.includes(question.id));
  const teacherIds = [...new Set(ids.filter((id) => id < 0).map((id) => Math.abs(id)))];
  let teacherQuestions: ReturnType<typeof mapTeacherQuestionForTest>[] = [];

  if (teacherIds.length > 0) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, lesson, text, options, answer, diagrams")
      .eq("level", level)
      .in("id", teacherIds);
    if (error) throw new Error("تعذّر تحميل أسئلة المدرس للتحقق من الاختبار.");
    teacherQuestions = (data ?? []).map((question) =>
      mapTeacherQuestionForTest({
        ...question,
        options: question.options as string[],
        diagrams: Array.isArray(question.diagrams) ? question.diagrams : [],
      }),
    );
  }

  return selectAttemptQuestions(ids, builtInQuestions, teacherQuestions);
}

const Level = z.enum(["easy", "medium", "hard"]);
const Unit = z.number().int().min(1).max(4);

export const getTestQuestionCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ unit: Unit }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Fetch all levels in one database round-trip, then build the same per-level pools in memory.
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, level, lesson, text, options, answer")
      .eq("unit", data.unit);
    if (error) throw new Error("تعذّر تحميل أعداد الأسئلة.");

    const questionsByLevel: Record<
      keyof typeof BANKS,
      ReturnType<typeof mapTeacherQuestionForTest>[]
    > = { easy: [], medium: [], hard: [] };

    for (const question of rows ?? []) {
      const level = question.level;
      if (level !== "easy" && level !== "medium" && level !== "hard") continue;
      questionsByLevel[level].push(
        mapTeacherQuestionForTest({
          ...question,
          options: question.options as string[],
          diagrams: [],
        }),
      );
    }

    return {
      easy: buildUnitTestPool(data.unit, BANKS.easy, questionsByLevel.easy).length,
      medium: buildUnitTestPool(data.unit, BANKS.medium, questionsByLevel.medium).length,
      hard: buildUnitTestPool(data.unit, BANKS.hard, questionsByLevel.hard).length,
    };
  });

export const getTestQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ unit: Unit, level: Level }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, lesson, text, options, answer, diagrams")
      .eq("unit", data.unit)
      .eq("level", data.level)
      .order("id", { ascending: true });
    if (error) throw new Error("تعذّر تحميل الأسئلة المضافة لهذه الوحدة والمستوى.");
    return (rows ?? []).map((question) =>
      mapTeacherQuestionForTest({
        ...question,
        options: question.options as string[],
        diagrams: Array.isArray(question.diagrams) ? question.diagrams : [],
      }),
    );
  });

/**
 * Atomically reduce the current balance using compare-and-set, so concurrent wrong answers
 * cannot push an account below the 20-point floor.
 */
async function deductWrongAnswerPoints(userId: string, level: keyof typeof BANKS) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  for (let retry = 0; retry < 10; retry++) {
    const { data: balance, error: readError } = await supabaseAdmin
      .from("user_points")
      .select("points")
      .eq("user_id", userId)
      .maybeSingle();
    if (readError) throw new Error("تعذّر قراءة رصيد النقاط.");

    const current = Number(balance?.points ?? 0);
    const next = applyWrongAnswerPenalty(level, current);
    if (next.deducted === 0) return next;

    const { data: updated, error: updateError } = await supabaseAdmin
      .from("user_points")
      .update({ points: next.total })
      .eq("user_id", userId)
      .eq("points", current)
      .select("points")
      .maybeSingle();
    if (updateError) throw new Error("تعذّر تحديث رصيد النقاط.");
    if (updated) {
      return { total: Number(updated.points), deducted: current - Number(updated.points) };
    }
    // Another transaction changed the balance. Re-read and retry with the new value.
  }

  throw new Error("تعذّر تحديث رصيد النقاط بسبب تعدد العمليات. حاول مرة أخرى.");
}

/** Registers a test attempt server-side; points can only be earned for questions in it. */
export const startAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z.object({ level: Level, questionIds: z.array(z.number().int()).length(10) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const uniqueIds = new Set(data.questionIds);
    if (uniqueIds.size !== 10) {
      throw new Error("لا يمكن بدء الاختبار إلا بـ10 أسئلة مختلفة ومتاحة.");
    }
    const resolvedQuestions = await questionsForIds(data.level, data.questionIds);
    if (resolvedQuestions.length !== 10) {
      throw new Error("لا يمكن بدء الاختبار إلا بـ10 أسئلة مختلفة ومتاحة.");
    }
    const ids = [...data.questionIds];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("test_attempts")
      .insert({ user_id: context.userId, level: data.level, question_ids: ids })
      .select("id")
      .single();
    if (error || !row) throw new Error("Could not start attempt");
    return { attemptId: row.id };
  });

/** Verifies the answer against the bank on the server and awards points once per question per attempt. */
export const submitAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        attemptId: z.string().uuid(),
        questionId: z.number().int(),
        selected: z.string().max(500),
        assisted: z.boolean().optional().default(false),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attempt } = await supabaseAdmin
      .from("test_attempts")
      .select("level, question_ids, user_id")
      .eq("id", data.attemptId)
      .maybeSingle();
    if (
      !attempt ||
      attempt.user_id !== context.userId ||
      attempt.question_ids.length !== 10 ||
      !attempt.question_ids.includes(data.questionId)
    ) {
      return { correct: false, awarded: 0, deducted: 0, total: null as number | null };
    }
    const level = attempt.level as keyof typeof BANKS;
    const { data: registered, error: registerError } = await supabaseAdmin
      .from("answered_questions")
      .upsert(
        {
          attempt_id: data.attemptId,
          user_id: context.userId,
          question_id: data.questionId,
          level,
        },
        { onConflict: "attempt_id,question_id", ignoreDuplicates: true },
      )
      .select("question_id");
    if (registerError) throw new Error("تعذّر تسجيل إجابة السؤال.");
    const firstSubmission = (registered ?? []).length > 0;

    const q = (await questionsForIds(level, [data.questionId]))[0];
    if (!q) return { correct: false, awarded: 0, deducted: 0, total: null as number | null };

    if (q.options[q.answer] !== data.selected) {
      if (firstSubmission && level !== "hard") {
        const penalty = await deductWrongAnswerPoints(context.userId, level);
        return {
          correct: false,
          awarded: 0,
          deducted: penalty.deducted,
          total: penalty.total,
        };
      }
      return { correct: false, awarded: 0, deducted: 0, total: null as number | null };
    }
    // A question explained by MODY remains ineligible for a reward, but a wrong
    // submitted answer still follows the normal penalty rules.
    if (data.assisted) {
      return { correct: true, awarded: 0, deducted: 0, total: null as number | null };
    }

    const claims = context.claims as { email?: string; user_metadata?: { username?: string } };
    const username = claims.user_metadata?.username || claims.email?.split("@")[0] || "Member";
    const { data: total, error } = await supabaseAdmin.rpc("award_points", {
      _attempt_id: data.attemptId,
      _user_id: context.userId,
      _question_id: data.questionId,
      _points: POINTS[level],
      _username: username,
    });
    if (error) throw new Error("Could not award points");
    return { correct: true, awarded: POINTS[level], deducted: 0, total: total as number };
  });
