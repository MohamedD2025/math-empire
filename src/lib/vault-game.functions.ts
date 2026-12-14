import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { mapTeacherQuestionForTest, selectAttemptQuestions } from "@/lib/test-question-pool";
import {
  getVaultLockUntil,
  getVaultProgress,
  getVaultReopenAt,
  getCompletedQuestionIds,
  getFreshVaultCandidateIds,
  isVaultLocked,
  isVaultReopenPending,
  isVaultLockMarker,
  isVaultCompletedMarker,
  VAULT_COMPLETED_QUESTION_ID,
  VAULT_LOCKOUT_QUESTION_ID,
  VAULT_LOCKOUT_MS,
  MO_DAWABA_REOPEN_QUESTION_IDS,
  VAULT_QUESTION_COUNT,
  VAULT_REWARD_POINTS,
  VAULT_REOPEN_MS,
} from "@/lib/vault-game.rules";

const VAULT_DATABASE_LEVEL = "hard";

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
      new TextEncoder().encode("vault-game-v2:" + userId + ":" + date),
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

async function chooseSevenHardQuestions(previousQuestionIds: number[] = []) {
  const teacherQuestions = await loadTeacherHardQuestions();
  const candidates = new Map<number, BankQuestion>();
  for (const question of [...HARD_BANK, ...teacherQuestions]) {
    if (
      question.id !== VAULT_LOCKOUT_QUESTION_ID &&
      question.id !== VAULT_COMPLETED_QUESTION_ID &&
      question.options.length >= 2 &&
      Number.isInteger(question.answer) &&
      question.answer >= 0 &&
      question.answer < question.options.length
    ) {
      candidates.set(question.id, question);
    }
  }
  const freshCandidates = getFreshVaultCandidateIds(
    [...candidates.keys()],
    previousQuestionIds,
  );
  const chosenIds = shuffle(freshCandidates).slice(0, VAULT_QUESTION_COUNT);
  if (chosenIds.length !== VAULT_QUESTION_COUNT) {
    throw new Error("لا توجد سبعة أسئلة صعبة مختلفة متاحة للخزنة حاليًا.");
  }
  return chosenIds;
}
async function latestVaultLockout(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("test_attempts")
    .select("created_at")
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL)
    .contains("question_ids", [VAULT_LOCKOUT_QUESTION_ID])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error("تعذّر التحقق من حالة قفل الخزنة.");
  if (!data?.created_at || !isVaultLocked(data.created_at)) return null;
  return getVaultLockUntil(data.created_at);
}

async function latestVaultCompletion(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [marked, legacyEmpty] = await Promise.all([
    supabaseAdmin
      .from("test_attempts")
      .select("id, question_ids, created_at")
      .eq("user_id", userId)
      .eq("level", VAULT_DATABASE_LEVEL)
      .contains("question_ids", [VAULT_COMPLETED_QUESTION_ID])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabaseAdmin
      .from("test_attempts")
      .select("id, question_ids, created_at")
      .eq("user_id", userId)
      .eq("level", VAULT_DATABASE_LEVEL)
      .filter("question_ids", "eq", "{}")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (marked.error || legacyEmpty.error) {
    throw new Error("تعذّر التحقق من موعد إعادة فتح الخزنة.");
  }
  const candidates = [marked.data, legacyEmpty.data].filter(
    (row): row is NonNullable<typeof row> => row !== null,
  );
  candidates.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return candidates[0] ?? null;
}

async function clearVaultAnsweredQuestions(userId: string, attemptId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("answered_questions")
    .delete()
    .eq("attempt_id", attemptId)
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL);
  if (error) throw new Error("تعذّر تجهيز سجل أسئلة محاولة الخزنة الجديدة.");
}

async function getOrCreateVaultAttempt(
  userId: string,
  previousQuestionIds: number[] = [],
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const id = await vaultAttemptId(userId, cairoDateKey());
  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids, created_at")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) throw new Error("تعذّر تحميل محاولة الخزنة.");

  if (existing) {
    if (
      existing.user_id !== userId ||
      existing.level !== VAULT_DATABASE_LEVEL ||
      !Array.isArray(existing.question_ids)
    ) {
      throw new Error("بيانات محاولة الخزنة غير صالحة.");
    }

    const currentIds = existing.question_ids;
    let isLegacyActiveAttempt = false;
    if (
      currentIds.length > 0 &&
      currentIds.length < VAULT_QUESTION_COUNT &&
      !isVaultLockMarker(currentIds) &&
      !isVaultCompletedMarker(currentIds)
    ) {
      const { count: savedAnswers, error: savedAnswersError } = await supabaseAdmin
        .from("answered_questions")
        .select("question_id", { count: "exact", head: true })
        .eq("attempt_id", id)
        .eq("user_id", userId)
        .eq("level", VAULT_DATABASE_LEVEL);
      if (savedAnswersError) {
        throw new Error("تعذّر التحقق من تقدم محاولة الخزنة القديمة.");
      }
      // Old five-question attempts did not save answer history. New rounds do,
      // so this distinguishes legacy progress from a player already answering
      // the current seven-question round.
      isLegacyActiveAttempt = (savedAnswers ?? 0) === 0;
    }

    let nextQuestionIds: number[] | null = null;
    const expectedIds = currentIds;
    let updateMessage = "تعذّر إعادة تجهيز أسئلة الخزنة.";

    if (isVaultLockMarker(currentIds)) {
      if (isVaultLocked(existing.created_at)) {
        throw new Error("الخزنة مقفولة مؤقتًا. حاول بعد انتهاء مدة القفل.");
      }
      nextQuestionIds = await chooseSevenHardQuestions(previousQuestionIds);
      updateMessage = "تعذّر إعادة تجهيز الخزنة بعد انتهاء القفل.";
    } else if (isVaultCompletedMarker(currentIds) || currentIds.length === 0) {
      if (isVaultReopenPending(existing.created_at)) {
        throw new Error("اكتملت الخزنة بالفعل. انتظر حتى يكتمل وقت إعادة فتحها.");
      }
      const lastRoundIds = getCompletedQuestionIds(currentIds);
      nextQuestionIds = await chooseSevenHardQuestions(
        lastRoundIds.length > 0 ? lastRoundIds : previousQuestionIds,
      );
      updateMessage = "تعذّر تجهيز أسئلة الخزنة الجديدة.";
    } else if (isLegacyActiveAttempt) {
      nextQuestionIds = await chooseSevenHardQuestions(previousQuestionIds);
      updateMessage = "تعذّر تحديث المحاولة القديمة إلى سبعة أسئلة.";
    } else {
      if (
        currentIds.length > VAULT_QUESTION_COUNT ||
        new Set(currentIds).size !== currentIds.length
      ) {
        throw new Error("تقدم الخزنة غير صالح. حاول تحديث الصفحة.");
      }
      return existing;
    }

    if (nextQuestionIds) {
      const { data: restarted, error: restartError } = await supabaseAdmin
        .from("test_attempts")
        .update({ question_ids: nextQuestionIds, created_at: new Date().toISOString() })
        .eq("id", id)
        .eq("user_id", userId)
        .eq("level", VAULT_DATABASE_LEVEL)
        .eq("created_at", existing.created_at)
        .filter("question_ids", "eq", exactArrayFilter(expectedIds))
        .select("id, user_id, level, question_ids, created_at")
        .maybeSingle();

      if (restartError) throw new Error(updateMessage);
      if (restarted) {
        await clearVaultAnsweredQuestions(userId, id);
        return restarted;
      }

      const { data: latest, error: latestError } = await supabaseAdmin
        .from("test_attempts")
        .select("id, user_id, level, question_ids, created_at")
        .eq("id", id)
        .eq("user_id", userId)
        .single();
      if (latestError || !latest) throw new Error("تعذّر تحميل محاولة الخزنة الجديدة.");
      return latest;
    }
  }

  const questionIds = await chooseSevenHardQuestions(previousQuestionIds);
  const { error: insertError } = await supabaseAdmin.from("test_attempts").insert({
    id,
    user_id: userId,
    level: VAULT_DATABASE_LEVEL,
    question_ids: questionIds,
  });

  if (insertError && insertError.code !== "23505") {
    throw new Error("تعذّر بدء لعبة الخزنة.");
  }

  const { data: attempt, error: attemptError } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids, created_at")
    .eq("id", id)
    .single();
  if (attemptError || !attempt) throw new Error("تعذّر تجهيز أسئلة الخزنة.");
  return attempt;
}
async function readVaultAttempt(userId: string, attemptId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids, created_at")
    .eq("id", attemptId)
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL)
    .maybeSingle();
  if (error || !data) throw new Error("محاولة الخزنة غير موجودة. حدّث الصفحة.");
  return data;
}

function exactArrayFilter(ids: number[]) {
  return "{" + ids.join(",") + "}";
}

const MO_DAWABA_REOPEN_CUTOFF = "2026-12-14T20:13:47.497Z";
const MO_DAWABA_ACCOUNT_NAME = "mo dawaba";

function normalizeAccountName(value: unknown) {
  return typeof value === "string"
    ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en")
    : "";
}

/**
 * One-time recovery for the exact account whose old vault lock predates this
 * release. It clears only that user's existing lock markers. Future wrong
 * answers receive the normal 12-hour lock because their timestamps are newer
 * than the cutoff. The replacement set is a small, manually audited set from
 * the built-in hard bank; no teacher-uploaded answer keys are used here.
 */
async function reopenMoDawabaVaultOnce(userId: string, claims: unknown) {
  const metadata = (claims as {
    name?: string;
    user_metadata?: { username?: string; full_name?: string; name?: string };
  }) ?? {};
  const claimNames = [
    metadata.name,
    metadata.user_metadata?.username,
    metadata.user_metadata?.full_name,
    metadata.user_metadata?.name,
  ].map(normalizeAccountName);
  let isTargetAccount = claimNames.includes(MO_DAWABA_ACCOUNT_NAME);

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (!isTargetAccount) {
    const [profile, points] = await Promise.all([
      supabaseAdmin.from("profiles").select("display_name").eq("user_id", userId).maybeSingle(),
      supabaseAdmin.from("user_points").select("username").eq("user_id", userId).maybeSingle(),
    ]);
    if (profile.error || points.error) return;
    isTargetAccount = [
      profile.data?.display_name,
      points.data?.username,
    ].map(normalizeAccountName).includes(MO_DAWABA_ACCOUNT_NAME);
  }
  if (!isTargetAccount) return;

  const cutoff = new Date(MO_DAWABA_REOPEN_CUTOFF);
  if (!Number.isFinite(cutoff.getTime())) return;
  const activeSince = new Date(Date.now() - VAULT_LOCKOUT_MS).toISOString();
  const { data: lockedAttempts, error: locksError } = await supabaseAdmin
    .from("test_attempts")
    .select("id, question_ids, created_at")
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL)
    .contains("question_ids", [VAULT_LOCKOUT_QUESTION_ID])
    .gt("created_at", activeSince)
    .lt("created_at", cutoff.toISOString())
    .order("created_at", { ascending: false });
  if (locksError || !lockedAttempts?.length) return;

  const todayAttemptId = await vaultAttemptId(userId, cairoDateKey());
  let todayWasReopened = false;

  for (const locked of lockedAttempts) {
    if (!isVaultLockMarker(locked.question_ids)) continue;
    const isToday = locked.id === todayAttemptId;
    const replacementIds = isToday
      ? [...MO_DAWABA_REOPEN_QUESTION_IDS]
      : [VAULT_COMPLETED_QUESTION_ID];
    const reopenedAt = isToday
      ? new Date().toISOString()
      : new Date(Date.now() - VAULT_REOPEN_MS - 1000).toISOString();
    const { data: updated, error } = await supabaseAdmin
      .from("test_attempts")
      .update({
        question_ids: replacementIds,
        created_at: reopenedAt,
      })
      .eq("id", locked.id)
      .eq("user_id", userId)
      .eq("level", VAULT_DATABASE_LEVEL)
      .eq("created_at", locked.created_at)
      .filter("question_ids", "eq", exactArrayFilter([VAULT_LOCKOUT_QUESTION_ID]))
      .select("id")
      .maybeSingle();
    if (error) throw new Error("تعذّر إعادة فتح الخزنة للحساب المحدد.");
    if (updated) {
      await clearVaultAnsweredQuestions(userId, locked.id);
      if (isToday) todayWasReopened = true;
    }
  }

  if (todayWasReopened) return;

  const { data: todayAttempt, error: todayLookupError } = await supabaseAdmin
    .from("test_attempts")
    .select("id")
    .eq("id", todayAttemptId)
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL)
    .maybeSingle();
  if (todayLookupError) throw new Error("تعذّر تجهيز محاولة الخزنة الجديدة.");
  if (todayAttempt) return;

  const { error: insertError } = await supabaseAdmin.from("test_attempts").insert({
    id: todayAttemptId,
    user_id: userId,
    level: VAULT_DATABASE_LEVEL,
    question_ids: [...MO_DAWABA_REOPEN_QUESTION_IDS],
  });
  if (insertError && insertError.code !== "23505") {
    throw new Error("تعذّر تجهيز الأسئلة المراجعة للخزنة.");
  }
}

export const getVaultGameState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await reopenMoDawabaVaultOnce(context.userId, context.claims);
    const lockedUntil = await latestVaultLockout(context.userId);
    if (lockedUntil) {
      return {
        status: "locked" as const,
        attemptId: null,
        questions: [],
        progress: 0,
        lockedUntil,
        rewardedNow: false,
      };
    }

    const previousCompletion = await latestVaultCompletion(context.userId);
    if (previousCompletion && isVaultReopenPending(previousCompletion.created_at)) {
      return {
        status: "completed" as const,
        attemptId: previousCompletion.id,
        questions: [],
        progress: VAULT_QUESTION_COUNT,
        lockedUntil: getVaultReopenAt(previousCompletion.created_at),
        rewardedNow: false,
      };
    }

    const previousQuestionIds = getCompletedQuestionIds(
      previousCompletion?.question_ids ?? [],
    );
    const attempt = await getOrCreateVaultAttempt(context.userId, previousQuestionIds);
    const remainingIds = attempt.question_ids;

    if (isVaultLockMarker(remainingIds)) {
      return {
        status: "locked" as const,
        attemptId: null,
        questions: [],
        progress: 0,
        lockedUntil: getVaultLockUntil(attempt.created_at),
        rewardedNow: false,
      };
    }
    if (isVaultCompletedMarker(remainingIds) || remainingIds.length === 0) {
      return {
        status: "completed" as const,
        attemptId: attempt.id,
        questions: [],
        progress: VAULT_QUESTION_COUNT,
        lockedUntil: getVaultReopenAt(attempt.created_at),
        rewardedNow: false,
      };
    }

    const questions = await questionsForIds(remainingIds);
    if (questions.length !== remainingIds.length) {
      throw new Error("بعض أسئلة الخزنة لم تعد متاحة. حاول تحديث الصفحة.");
    }
    const progress = getVaultProgress(remainingIds);

    return {
      status: "ready" as const,
      attemptId: attempt.id,
      questions: questions.map((question) => ({
        id: question.id,
        lesson: question.lesson,
        text: question.text,
        options: question.options,
        diagrams: question.diagrams ?? [],
      })),
      progress,
      lockedUntil: null,
      rewardedNow: false,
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
      };
    }

    const expectedAttemptId = await vaultAttemptId(context.userId, cairoDateKey());
    if (data.attemptId !== expectedAttemptId) {
      throw new Error("انتهت صلاحية محاولة الخزنة. حدّث الصفحة لبدء محاولة اليوم.");
    }

    let attempt = await readVaultAttempt(context.userId, expectedAttemptId);
    if (isVaultLockMarker(attempt.question_ids)) {
      return {
        correct: false,
        lockedUntil: getVaultLockUntil(attempt.created_at),
        progress: 0,
        completed: false,
        awarded: 0,
      };
    }
    if (isVaultCompletedMarker(attempt.question_ids) || attempt.question_ids.length === 0) {
      return {
        correct: true,
        lockedUntil: null,
        progress: VAULT_QUESTION_COUNT,
        completed: true,
        awarded: 0,
      };
    }

    if (!attempt.question_ids.includes(data.questionId)) {
      throw new Error("السؤال ده مش ضمن أسئلة محاولتك الحالية.");
    }

    const questions = await questionsForIds([data.questionId]);
    const question = questions[0];
    if (!question) throw new Error("السؤال لم يعد متاحًا.");

    if (question.options[question.answer] !== data.selected) {
      const { data: lockedAttempt, error: lockError } = await supabaseAdminUpdateLock(
        context.userId,
        attempt.id,
        attempt.question_ids,
      );
      if (lockError) throw new Error("تعذّر تسجيل قفل الخزنة.");
      if (lockedAttempt) {
        const nextLock = getVaultLockUntil(lockedAttempt.created_at);
        return {
          correct: false,
          lockedUntil: nextLock,
          progress: 0,
          completed: false,
          awarded: 0,
        };
      }

      attempt = await readVaultAttempt(context.userId, expectedAttemptId);
      if (isVaultLockMarker(attempt.question_ids)) {
        return {
          correct: false,
          lockedUntil: getVaultLockUntil(attempt.created_at),
          progress: 0,
          completed: false,
          awarded: 0,
        };
      }
      if (!attempt.question_ids.includes(data.questionId)) {
        return {
          correct: true,
          lockedUntil: null,
          progress: getVaultProgress(attempt.question_ids),
          completed:
            isVaultCompletedMarker(attempt.question_ids) || attempt.question_ids.length === 0,
          awarded: 0,
        };
      }
      throw new Error("تغير تقدم الخزنة في نفس اللحظة. حدّث الصفحة وحاول مرة أخرى.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    for (let retry = 0; retry < 3; retry++) {
      attempt = await readVaultAttempt(context.userId, expectedAttemptId);
      const currentIds = attempt.question_ids;
      if (isVaultCompletedMarker(currentIds)) {
        return {
          correct: true,
          lockedUntil: null,
          progress: VAULT_QUESTION_COUNT,
          completed: true,
          awarded: 0,
        };
      }
      if (isVaultLockMarker(currentIds)) {
        return {
          correct: false,
          lockedUntil: getVaultLockUntil(attempt.created_at),
          progress: 0,
          completed: false,
          awarded: 0,
        };
      }
      if (!currentIds.includes(data.questionId)) {
        return {
          correct: true,
          lockedUntil: null,
          progress: getVaultProgress(currentIds),
          completed: currentIds.length === 0 || isVaultCompletedMarker(currentIds),
          awarded: 0,
        };
      }

      const { error: answeredError } = await supabaseAdmin
        .from("answered_questions")
        .upsert(
          {
            attempt_id: attempt.id,
            user_id: context.userId,
            question_id: data.questionId,
            level: VAULT_DATABASE_LEVEL,
          },
          { onConflict: "attempt_id,question_id", ignoreDuplicates: true },
        );
      if (answeredError) throw new Error("تعذّر حفظ إجابة الخزنة.");

      const remainingIds = currentIds.filter((id) => id !== data.questionId);
      const isFinalAnswer = remainingIds.length === 0;
      let total: number | null = null;

      let completedQuestionIds: number[] = [];
      if (isFinalAnswer) {
        const { data: answeredRows, error: answeredRowsError } = await supabaseAdmin
          .from("answered_questions")
          .select("question_id")
          .eq("attempt_id", attempt.id)
          .eq("user_id", context.userId)
          .eq("level", VAULT_DATABASE_LEVEL);
        if (answeredRowsError) throw new Error("تعذّر التحقق من اكتمال أسئلة الخزنة.");
        completedQuestionIds = [...new Set((answeredRows ?? []).map((row) => row.question_id))];
        if (completedQuestionIds.length !== VAULT_QUESTION_COUNT) {
          throw new Error("لم يكتمل تسجيل الأسئلة السبعة. حدّث الصفحة وحاول مرة أخرى.");
        }

        const claims = context.claims as {
          email?: string;
          user_metadata?: { username?: string };
        };
        const username = claims.user_metadata?.username || claims.email?.split("@")[0] || "Member";
        const { data: points, error: awardError } = await supabaseAdmin.rpc("award_points", {
          _attempt_id: attempt.id,
          _user_id: context.userId,
          _question_id: data.questionId,
          _points: VAULT_REWARD_POINTS,
          _username: username,
        });
        if (awardError) throw new Error("تعذّر إضافة مكافأة الخزنة. حاول مرة أخرى.");
        total = Number(points);
      }

      const completedAt = new Date().toISOString();
      const completedMarkerIds = [VAULT_COMPLETED_QUESTION_ID, ...completedQuestionIds];
      const { data: updated, error: updateError } = await supabaseAdmin
        .from("test_attempts")
        .update({
          question_ids: isFinalAnswer ? completedMarkerIds : remainingIds,
          ...(isFinalAnswer ? { created_at: completedAt } : {}),
        })
        .eq("id", attempt.id)
        .eq("user_id", context.userId)
        .eq("level", VAULT_DATABASE_LEVEL)
        .filter("question_ids", "eq", exactArrayFilter(currentIds))
        .select("question_ids, created_at")
        .maybeSingle();

      if (updateError) throw new Error("تعذّر حفظ تقدمك في الخزنة.");
      if (updated) {
        return {
          correct: true,
          lockedUntil: isFinalAnswer ? getVaultReopenAt(updated.created_at) : null,
          progress: isFinalAnswer ? VAULT_QUESTION_COUNT : getVaultProgress(updated.question_ids),
          completed: isVaultCompletedMarker(updated.question_ids),
          awarded: isFinalAnswer ? VAULT_REWARD_POINTS : 0,
          total,
        };
      }
    }

    attempt = await readVaultAttempt(context.userId, expectedAttemptId);
    return {
      correct: attempt.question_ids.length < VAULT_QUESTION_COUNT,
      lockedUntil: null,
      progress: getVaultProgress(attempt.question_ids),
      completed: attempt.question_ids.length === 0,
      awarded: 0,
      total: null,
    };
  });

async function supabaseAdminUpdateLock(userId: string, attemptId: string, questionIds: number[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("test_attempts")
    .update({
      question_ids: [VAULT_LOCKOUT_QUESTION_ID],
      created_at: new Date().toISOString(),
    })
    .eq("id", attemptId)
    .eq("user_id", userId)
    .eq("level", VAULT_DATABASE_LEVEL)
    .filter("question_ids", "eq", exactArrayFilter(questionIds))
    .select("created_at")
    .maybeSingle();
  return { data, error };
}
