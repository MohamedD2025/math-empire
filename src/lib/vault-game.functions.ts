import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { mapTeacherQuestionForTest, selectAttemptQuestions } from "@/lib/test-question-pool";
import {
  getVaultLockUntil,
  getVaultProgress,
  isVaultLocked,
  VAULT_LOCKOUT_QUESTION_ID,
  VAULT_QUESTION_COUNT,
  VAULT_REWARD_POINTS,
  VAULT_REWARD_QUESTION_ID,
} from "@/lib/vault-game.rules";

const VAULT_LEVEL = "vault";

function cairoDateKey() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day");
}

async function vaultAttemptId(userId: string, date: string) {
  const secret = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!secret) throw new Error("تعذّر تجهيز الخزنة حاليًا.");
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
      new TextEncoder().encode("vault-game-v1:" + userId + ":" + date),
    ),
  );
  const bytes = signature.slice(0, 16);
  bytes[6] = (bytes[6]! & 0x0f) | 0x50;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, "0")).join("");
  return (
    hex.slice(0, 8) +
    "-" +
    hex.slice(8, 12) +
    "-" +
    hex.slice(12, 16) +
    "-" +
    hex.slice(16, 20) +
    "-" +
    hex.slice(20)
  );
}

function usernameFromClaims(claims: unknown) {
  const value = claims as {
    email?: string;
    user_metadata?: { username?: string };
  };
  return value.user_metadata?.username || value.email?.split("@")[0] || "Member";
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = result[index]!;
    result[index] = result[swapIndex]!;
    result[swapIndex] = current;
  }
  return result;
}

async function loadTeacherHardQuestions(): Promise<BankQuestion[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("teacher_questions")
    .select("id, lesson, text, options, answer, diagrams")
    .eq("level", "hard");
  if (error) throw new Error("تعذّر تحميل الأسئلة الصعبة.");
  return (data ?? []).map((question) =>
    mapTeacherQuestionForTest({
      ...question,
      options: question.options as string[],
      diagrams: Array.isArray(question.diagrams) ? question.diagrams : [],
    }),
  );
}

async function questionsForIds(ids: number[]): Promise<BankQuestion[]> {
  const builtInQuestions = HARD_BANK.filter((question) => ids.includes(question.id));
  const teacherIds = [...new Set(ids.filter((id) => id < 0).map((id) => Math.abs(id)))];
  let teacherQuestions: BankQuestion[] = [];

  if (teacherIds.length > 0) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, lesson, text, options, answer, diagrams")
      .eq("level", "hard")
      .in("id", teacherIds);
    if (error) throw new Error("تعذّر تحميل أسئلة الخزنة للتحقق من الإجابات.");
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

async function getOrCreateVaultAttempt(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const id = await vaultAttemptId(userId, cairoDateKey());
  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) throw new Error("تعذّر تحميل محاولة الخزنة.");
  let attempt = existing;

  if (!attempt) {
    const teacherQuestions = await loadTeacherHardQuestions();
    const candidates = new Map<number, BankQuestion>();
    for (const question of [...HARD_BANK, ...teacherQuestions]) {
      if (
        question.options.length >= 2 &&
        Number.isInteger(question.answer) &&
        question.answer >= 0 &&
        question.answer < question.options.length
      ) {
        candidates.set(question.id, question);
      }
    }
    const chosen = shuffle([...candidates.values()]).slice(0, VAULT_QUESTION_COUNT);
    if (chosen.length !== VAULT_QUESTION_COUNT) {
      throw new Error("لا توجد خمسة أسئلة صعبة متاحة للخزنة حاليًا.");
    }

    const { error: insertError } = await supabaseAdmin.from("test_attempts").insert({
      id,
      user_id: userId,
      level: VAULT_LEVEL,
      question_ids: chosen.map((question) => question.id),
    });
    if (insertError && insertError.code !== "23505") {
      throw new Error("تعذّر بدء لعبة الخزنة.");
    }

    const { data: created, error: createdError } = await supabaseAdmin
      .from("test_attempts")
      .select("id, user_id, level, question_ids")
      .eq("id", id)
      .single();
    if (createdError || !created) throw new Error("تعذّر تجهيز أسئلة الخزنة.");
    attempt = created;
  }

  if (
    attempt.user_id !== userId ||
    attempt.level !== VAULT_LEVEL ||
    attempt.question_ids.length !== VAULT_QUESTION_COUNT ||
    new Set(attempt.question_ids).size !== VAULT_QUESTION_COUNT
  ) {
    throw new Error("بيانات محاولة الخزنة غير صالحة.");
  }

  return attempt;
}

async function latestVaultLockout(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("answered_questions")
    .select("created_at")
    .eq("user_id", userId)
    .eq("level", VAULT_LEVEL)
    .eq("question_id", VAULT_LOCKOUT_QUESTION_ID)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error("تعذّر التحقق من حالة قفل الخزنة.");
  if (!data?.created_at || !isVaultLocked(data.created_at)) return null;
  return getVaultLockUntil(data.created_at);
}

async function readAnsweredQuestionIds(userId: string, attemptId: string, questionIds: number[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("answered_questions")
    .select("question_id")
    .eq("user_id", userId)
    .eq("attempt_id", attemptId)
    .eq("level", VAULT_LEVEL)
    .in("question_id", questionIds);
  if (error) throw new Error("تعذّر تحميل تقدمك في الخزنة.");
  return [...new Set((data ?? []).map((row) => row.question_id))];
}

async function awardVaultRewardIfComplete(
  userId: string,
  attemptId: string,
  questionIds: number[],
  username: string,
) {
  const answeredQuestionIds = await readAnsweredQuestionIds(userId, attemptId, questionIds);
  const progress = getVaultProgress(questionIds, answeredQuestionIds);
  if (progress !== VAULT_QUESTION_COUNT) {
    return {
      progress,
      answeredQuestionIds,
      completed: false,
      awarded: 0,
      total: null as number | null,
    };
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: claim, error: claimError } = await supabaseAdmin
    .from("answered_questions")
    .upsert(
      {
        attempt_id: attemptId,
        user_id: userId,
        question_id: VAULT_REWARD_QUESTION_ID,
        level: VAULT_LEVEL,
      },
      { onConflict: "attempt_id,question_id", ignoreDuplicates: true },
    )
    .select("id");

  if (claimError) throw new Error("تعذّر تأكيد مكافأة الخزنة.");
  if (!claim?.length) {
    return {
      progress,
      answeredQuestionIds,
      completed: true,
      awarded: 0,
      total: null as number | null,
    };
  }

  const { data: total, error: awardError } = await supabaseAdmin.rpc("award_points", {
    _attempt_id: attemptId,
    _user_id: userId,
    _question_id: VAULT_REWARD_QUESTION_ID,
    _points: VAULT_REWARD_POINTS,
    _username: username,
  });

  if (awardError) {
    await supabaseAdmin
      .from("answered_questions")
      .delete()
      .eq("attempt_id", attemptId)
      .eq("user_id", userId)
      .eq("question_id", VAULT_REWARD_QUESTION_ID);
    throw new Error("تعذّر إضافة مكافأة الخزنة. حاول تحديث الصفحة.");
  }

  return {
    progress,
    answeredQuestionIds,
    completed: true,
    awarded: VAULT_REWARD_POINTS,
    total: Number(total),
  };
}

export const getVaultGameState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const lockedUntil = await latestVaultLockout(context.userId);
    if (lockedUntil) {
      return {
        status: "locked" as const,
        attemptId: null,
        questions: [],
        answeredQuestionIds: [],
        progress: 0,
        lockedUntil,
        rewardedNow: false,
      };
    }

    const attempt = await getOrCreateVaultAttempt(context.userId);
    const questions = await questionsForIds(attempt.question_ids);
    if (questions.length !== VAULT_QUESTION_COUNT) {
      throw new Error("بعض أسئلة الخزنة لم تعد متاحة. حاول تحديث الصفحة.");
    }

    const answeredQuestionIds = await readAnsweredQuestionIds(
      context.userId,
      attempt.id,
      attempt.question_ids,
    );
    const progress = getVaultProgress(attempt.question_ids, answeredQuestionIds);
    const reward =
      progress === VAULT_QUESTION_COUNT
        ? await awardVaultRewardIfComplete(
            context.userId,
            attempt.id,
            attempt.question_ids,
            usernameFromClaims(context.claims),
          )
        : null;

    return {
      status: progress === VAULT_QUESTION_COUNT ? ("completed" as const) : ("ready" as const),
      attemptId: attempt.id,
      questions: questions.map((question) => ({
        id: question.id,
        lesson: question.lesson,
        text: question.text,
        options: question.options,
        diagrams: question.diagrams ?? [],
      })),
      answeredQuestionIds,
      progress,
      lockedUntil: null,
      rewardedNow: Boolean(reward?.awarded),
    };
  });

export const submitVaultAnswer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value) =>
    z
      .object({
        attemptId: z.string().uuid(),
        questionId: z.number().int(),
        selected: z.string().max(500),
      })
      .parse(value),
  )
  .handler(async ({ data, context }) => {
    const lockedUntil = await latestVaultLockout(context.userId);
    if (lockedUntil) {
      return {
        correct: false,
        lockedUntil,
        progress: 0,
        completed: false,
        awarded: 0,
        answeredQuestionIds: [],
      };
    }

    const expectedAttemptId = await vaultAttemptId(context.userId, cairoDateKey());
    if (data.attemptId !== expectedAttemptId) {
      throw new Error("انتهت صلاحية محاولة الخزنة. حدّث الصفحة لبدء محاولة اليوم.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("test_attempts")
      .select("id, user_id, level, question_ids")
      .eq("id", expectedAttemptId)
      .maybeSingle();

    if (
      attemptError ||
      !attempt ||
      attempt.user_id !== context.userId ||
      attempt.level !== VAULT_LEVEL ||
      attempt.question_ids.length !== VAULT_QUESTION_COUNT ||
      !attempt.question_ids.includes(data.questionId)
    ) {
      throw new Error("محاولة الخزنة غير صالحة. حدّث الصفحة وحاول مرة أخرى.");
    }

    const questions = await questionsForIds([data.questionId]);
    const question = questions[0];
    if (!question) throw new Error("السؤال لم يعد متاحًا.");

    const previousAnswers = await readAnsweredQuestionIds(
      context.userId,
      attempt.id,
      attempt.question_ids,
    );

    if (previousAnswers.includes(data.questionId)) {
      const reward = await awardVaultRewardIfComplete(
        context.userId,
        attempt.id,
        attempt.question_ids,
        usernameFromClaims(context.claims),
      );
      return {
        correct: true,
        progress: reward.progress,
        completed: reward.completed,
        awarded: reward.awarded,
        total: reward.total,
        answeredQuestionIds: reward.answeredQuestionIds,
        lockedUntil: null,
      };
    }

    if (question.options[question.answer] !== data.selected) {
      const { data: lockRow, error: lockError } = await supabaseAdmin
        .from("answered_questions")
        .insert({
          attempt_id: attempt.id,
          user_id: context.userId,
          question_id: VAULT_LOCKOUT_QUESTION_ID,
          level: VAULT_LEVEL,
        })
        .select("created_at")
        .single();

      let failedAt = lockRow?.created_at;
      if (lockError?.code === "23505") {
        const { data: previousLock, error: previousLockError } = await supabaseAdmin
          .from("answered_questions")
          .select("created_at")
          .eq("attempt_id", attempt.id)
          .eq("user_id", context.userId)
          .eq("question_id", VAULT_LOCKOUT_QUESTION_ID)
          .maybeSingle();
        if (previousLockError) throw new Error("تعذّر تسجيل قفل الخزنة.");
        failedAt = previousLock?.created_at;
      } else if (lockError) {
        throw new Error("تعذّر تسجيل قفل الخزنة.");
      }

      const nextLock = failedAt ? getVaultLockUntil(failedAt) : null;
      return {
        correct: false,
        progress: previousAnswers.length,
        completed: false,
        awarded: 0,
        answeredQuestionIds: previousAnswers,
        lockedUntil: nextLock,
      };
    }

    const { error: answerError } = await supabaseAdmin.from("answered_questions").upsert(
      {
        attempt_id: attempt.id,
        user_id: context.userId,
        question_id: data.questionId,
        level: VAULT_LEVEL,
      },
      { onConflict: "attempt_id,question_id", ignoreDuplicates: true },
    );
    if (answerError) throw new Error("تعذّر تسجيل إجابتك. حاول مرة أخرى.");

    const reward = await awardVaultRewardIfComplete(
      context.userId,
      attempt.id,
      attempt.question_ids,
      usernameFromClaims(context.claims),
    );

    return {
      correct: true,
      progress: reward.progress,
      completed: reward.completed,
      awarded: reward.awarded,
      total: reward.total,
      answeredQuestionIds: reward.answeredQuestionIds,
      lockedUntil: null,
    };
  });
