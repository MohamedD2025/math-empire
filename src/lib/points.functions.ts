import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK } from "@/lib/test-bank";
import { mapTeacherQuestionForTest } from "@/lib/test-question-pool";

const BANKS = { easy: EASY_BANK, medium: MEDIUM_BANK, hard: HARD_BANK } as const;
const POINTS = { easy: 3, medium: 4, hard: 7 } as const;
async function bankFor(level: keyof typeof BANKS) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("id, lesson, text, options, answer")
    .eq("level", level);
  if (error) throw new Error("تعذّر تحميل أسئلة المدرس للتحقق من الاختبار.");
  // Built-in questions use positive IDs; teacher-created questions use a separate negative ID space.
  const teacherQuestions = (data ?? []).map((question) => ({
    ...question,
    id: -Math.abs(Number(question.id)),
  })) as (typeof BANKS)[typeof level][number][];
  return [...BANKS[level], ...teacherQuestions];
}
const Level = z.enum(["easy", "medium", "hard"]);
const Unit = z.number().int().min(1).max(4);

export const getTestQuestionCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ unit: Unit }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    async function countFor(level: keyof typeof BANKS) {
      const { count, error } = await supabaseAdmin
        .from("teacher_questions")
        .select("id", { count: "exact", head: true })
        .eq("unit", data.unit)
        .eq("level", level);
      if (error) throw new Error("تعذّر تحميل أعداد الأسئلة المضافة.");
      return count ?? 0;
    }
    const [easy, medium, hard] = await Promise.all([
      countFor("easy"),
      countFor("medium"),
      countFor("hard"),
    ]);
    return { easy, medium, hard };
  });

export const getTestQuestions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ unit: Unit, level: Level }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, lesson, text, options, answer, diagrams")
      .eq("unit", data.unit)
      .eq("level", data.level)
      .order("id", { ascending: true });
    if (error) throw new Error("تعذّر تحميل الأسئلة المضافة لهذه الوحدة والمستوى.");
    return (rows ?? []).map((question) => {
      const databaseId = Number(question.id);
      if (!Number.isSafeInteger(databaseId) || databaseId === 0) {
        throw new Error("يوجد سؤال مضاف بمعرّف غير صالح. راجع بنك أسئلة المدرس.");
      }
      return {
        id: -Math.abs(databaseId),
        lesson: question.lesson,
        text: question.text,
        options: question.options as string[],
        answer: question.answer,
        diagrams: Array.isArray(question.diagrams) ? question.diagrams : [],
      };
    });
  });

/** Registers a test attempt server-side; points can only be earned for questions in it. */
export const startAttempt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ level: Level, questionIds: z.array(z.number().int()).length(10) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const bank = await bankFor(data.level);
    const uniqueIds = new Set(data.questionIds);
    const availableIds = new Set(bank.map((question) => question.id));
    if (uniqueIds.size !== 10 || data.questionIds.some((id) => !availableIds.has(id))) {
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
  .inputValidator((d) =>
    z
      .object({
        attemptId: z.string().uuid(),
        questionId: z.number().int(),
        selected: z.string().max(500),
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
      !attempt.question_ids.includes(data.questionId)
    ) {
      return { correct: false, awarded: 0, total: null as number | null };
    }
    const level = attempt.level as keyof typeof BANKS;
    await supabaseAdmin.from("answered_questions").upsert(
      {
        attempt_id: data.attemptId,
        user_id: context.userId,
        question_id: data.questionId,
        level,
      },
      { onConflict: "attempt_id,question_id", ignoreDuplicates: true },
    );
    const q = (await bankFor(level)).find((b) => b.id === data.questionId);
    if (!q || q.options[q.answer] !== data.selected)
      return { correct: false, awarded: 0, total: null as number | null };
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
    return { correct: true, awarded: POINTS[level], total: total as number };
  });
