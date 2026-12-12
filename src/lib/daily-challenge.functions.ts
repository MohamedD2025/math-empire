import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { mapTeacherQuestionForTest } from "@/lib/test-question-pool";

function cairoDateKey() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** A stable, private attempt ID makes opening the challenge idempotent across tabs/devices. */
async function dailyAttemptId(userId: string, date: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("تعذّر تجهيز التحدي اليومي حاليًا.");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`daily-hard-v1:${userId}:${date}`),
    ),
  );
  const bytes = signature.slice(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function getHardQuestions() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("id, lesson, text, options, answer, diagrams")
    .eq("level", "hard");
  if (error) throw new Error("تعذّر تحميل الأسئلة الصعبة.");
  const teacherQuestions = (data ?? []).map((question) =>
    mapTeacherQuestionForTest({
      ...question,
      options: question.options as string[],
      diagrams: Array.isArray(question.diagrams) ? question.diagrams : [],
    }),
  );
  return [...HARD_BANK, ...teacherQuestions].filter(
    (question) =>
      question.options.length >= 2 &&
      Number.isInteger(question.answer) &&
      question.answer >= 0 &&
      question.answer < question.options.length,
  );
}

async function getHardQuestionById(questionId: number): Promise<BankQuestion | null> {
  const builtInQuestion = HARD_BANK.find((question) => question.id === questionId);
  if (builtInQuestion) return builtInQuestion;
  if (questionId >= 0) return null;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("id, lesson, text, options, answer, diagrams")
    .eq("level", "hard")
    .eq("id", Math.abs(questionId))
    .maybeSingle();
  if (error) throw new Error("تعذّر تحميل سؤال التحدي اليومي.");
  if (!data) return null;

  return mapTeacherQuestionForTest({
    ...data,
    options: data.options as string[],
    diagrams: Array.isArray(data.diagrams) ? data.diagrams : [],
  });
}

async function getOrCreateDailyChallenge(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const date = cairoDateKey();
  const attemptId = await dailyAttemptId(userId, date);
  let { data: attempt, error } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids")
    .eq("id", attemptId)
    .maybeSingle();
  if (error) throw new Error("تعذّر تحميل التحدي اليومي.");

  let newlySelectedQuestion: BankQuestion | null = null;
  if (!attempt) {
    const candidates = await getHardQuestions();
    if (!candidates.length) throw new Error("لا توجد أسئلة صعبة متاحة حاليًا.");
    const chosen = candidates[Math.floor(Math.random() * candidates.length)]!;
    newlySelectedQuestion = chosen;
    const { error: insertError } = await supabaseAdmin.from("test_attempts").insert({
      id: attemptId,
      user_id: userId,
      level: "hard",
      question_ids: [chosen.id],
    });
    // A simultaneous request for the same user/day may have created the row first.
    if (insertError && insertError.code !== "23505") {
      throw new Error("تعذّر إنشاء التحدي اليومي.");
    }
    const result = await supabaseAdmin
      .from("test_attempts")
      .select("id, user_id, level, question_ids")
      .eq("id", attemptId)
      .single();
    attempt = result.data;
    error = result.error;
    if (error || !attempt) throw new Error("تعذّر تجهيز سؤال التحدي اليومي.");
  }

  if (attempt.user_id !== userId || attempt.level !== "hard" || attempt.question_ids.length !== 1) {
    throw new Error("بيانات التحدي اليومي غير صالحة.");
  }
  const questionId = attempt.question_ids[0]!;
  const question =
    newlySelectedQuestion?.id === questionId
      ? newlySelectedQuestion
      : await getHardQuestionById(questionId);
  if (!question) throw new Error("السؤال اليومي لم يعد متاحًا. حاول تحديث الصفحة.");

  const { data: completedRow, error: completedError } = await supabaseAdmin
    .from("answered_questions")
    .select("id")
    .eq("attempt_id", attemptId)
    .eq("question_id", questionId)
    .maybeSingle();
  if (completedError) throw new Error("تعذّر التحقق من حالة التحدي.");

  return {
    attemptId,
    question,
    completed: Boolean(completedRow),
  };
}

export const getDailyHardChallenge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { question, completed } = await getOrCreateDailyChallenge(context.userId);
    return {
      question: {
        id: question.id,
        lesson: question.lesson,
        text: question.text,
        options: question.options,
        diagrams: question.diagrams ?? [],
      },
      completed,
      reward: 20,
    };
  });

export const submitDailyHardChallenge = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        questionId: z.number().int(),
        selected: z.string().max(500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const attemptId = await dailyAttemptId(context.userId, cairoDateKey());
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("test_attempts")
      .select("id, user_id, level, question_ids")
      .eq("id", attemptId)
      .maybeSingle();

    if (
      attemptError ||
      !attempt ||
      attempt.user_id !== context.userId ||
      attempt.level !== "hard" ||
      attempt.question_ids.length !== 1 ||
      attempt.question_ids[0] !== data.questionId
    ) {
      return { correct: false, completed: false, awarded: 0, total: null as number | null };
    }

    const questions = await getHardQuestions();
    const question = questions.find((item) => item.id === data.questionId);
    if (!question) throw new Error("السؤال لم يعد متاحًا.");
    if (question.options[question.answer] !== data.selected) {
      return { correct: false, completed: false, awarded: 0, total: null as number | null };
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("answered_questions")
      .select("id")
      .eq("attempt_id", attemptId)
      .eq("question_id", data.questionId)
      .maybeSingle();
    if (existingError) throw new Error("تعذّر التحقق من إجابتك.");
    if (existing) {
      return { correct: true, completed: true, awarded: 0, total: null as number | null };
    }

    const { error: insertError } = await supabaseAdmin.from("answered_questions").insert({
      attempt_id: attemptId,
      user_id: context.userId,
      question_id: data.questionId,
      level: "hard",
    });
    if (insertError?.code === "23505") {
      return { correct: true, completed: true, awarded: 0, total: null as number | null };
    }
    if (insertError) throw new Error("تعذّر تسجيل إكمال التحدي.");

    const claims = context.claims as { email?: string; user_metadata?: { username?: string } };
    const username = claims.user_metadata?.username || claims.email?.split("@")[0] || "Member";
    const { data: total, error: awardError } = await supabaseAdmin.rpc("award_points", {
      _attempt_id: attemptId,
      _user_id: context.userId,
      _question_id: data.questionId,
      _points: 20,
      _username: username,
    });
    if (awardError) {
      // Allow a retry if the points operation failed before it was committed.
      await supabaseAdmin
        .from("answered_questions")
        .delete()
        .eq("attempt_id", attemptId)
        .eq("question_id", data.questionId)
        .eq("user_id", context.userId);
      throw new Error("تعذّر إضافة نقاط التحدي. حاول مرة أخرى.");
    }

    return { correct: true, completed: true, awarded: 20, total: total as number };
  });
