import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { HARD_BANK } from "@/lib/test-bank";
import { deduplicateBankQuestions, mapTeacherQuestionForTest } from "@/lib/test-question-pool";
import {
  addDailyAttemptMarkers,
  consumeDailyWrongAttempt,
  getDailyAttemptsRemaining,
  isDailyChallengeLocked,
  DAILY_LOCKED_MARKER,
  DAILY_ANSWER_KEY_FIX_MARKER,
  DAILY_WRONG_ATTEMPT_MARKERS,
} from "@/lib/daily-challenge.rules";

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
      new TextEncoder().encode("daily-hard-v1:" + userId + ":" + date),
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
  const reservedIds = new Set<number>([
    DAILY_LOCKED_MARKER,
    DAILY_ANSWER_KEY_FIX_MARKER,
    ...DAILY_WRONG_ATTEMPT_MARKERS,
  ]);
  return deduplicateBankQuestions([...HARD_BANK, ...teacherQuestions]).filter(
    (question) => !reservedIds.has(question.id),
  );
}

function exactArrayFilter(ids: number[]) {
  return "{" + ids.join(",") + "}";
}

async function ensureDailyAttemptMarkers(userId: string, attemptId: string, currentIds: number[]) {
  let ids = currentIds;
  for (let retry = 0; retry < 3; retry += 1) {
    const normalized = addDailyAttemptMarkers(ids);
    if (normalized.length === ids.length) return ids;

    const { data: updated, error } = await (
      await import("@/integrations/supabase/client.server")
    ).supabaseAdmin
      .from("test_attempts")
      .update({ question_ids: normalized })
      .eq("id", attemptId)
      .eq("user_id", userId)
      .eq("level", "hard")
      .filter("question_ids", "eq", exactArrayFilter(ids))
      .select("question_ids")
      .maybeSingle();

    if (error) throw new Error("تعذّر تجهيز محاولات التحدي اليومي.");
    if (updated) return updated.question_ids;

    const { data: latest, error: latestError } = await (
      await import("@/integrations/supabase/client.server")
    ).supabaseAdmin
      .from("test_attempts")
      .select("question_ids")
      .eq("id", attemptId)
      .eq("user_id", userId)
      .single();
    if (latestError || !latest) throw new Error("تعذّر تحديث حالة التحدي اليومي.");
    ids = latest.question_ids;
  }
  throw new Error("تعذّر مزامنة محاولات التحدي. حدّث الصفحة وحاول مرة أخرى.");
}


function isKnownMisgradedHexagonQuestion(question: { text: string; options: string[] }) {
  const normalizedText = question.text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[^a-z0-9\u0600-\u06FF]/g, "");
  return normalizedText.includes("abcdef") && normalizedText.includes("2sinx4siny6cosz");
}

function isZeroOption(value: string) {
  const normalized = value
    .normalize("NFKC")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
  const numeric = normalized.replace(/[^0-9.+-]/g, "");
  return numeric.length > 0 && /^[-+]?0+(?:\.0+)?$/.test(numeric);
}

function getDailyChallengeAnswerIndex(question: {
  text: string;
  options: string[];
  answer: number;
}) {
  if (isKnownMisgradedHexagonQuestion(question)) {
    const zeroIndex = question.options.findIndex(isZeroOption);
    if (zeroIndex >= 0) return zeroIndex;
  }
  return question.answer;
}

async function applyDailyAnswerKeyRecovery(
  userId: string,
  attemptId: string,
  questionId: number,
  currentIds: number[],
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  let ids = currentIds;

  for (let retry = 0; retry < 3; retry += 1) {
    if (ids.includes(DAILY_ANSWER_KEY_FIX_MARKER)) return ids;

    const recovered = [questionId, ...DAILY_WRONG_ATTEMPT_MARKERS, DAILY_ANSWER_KEY_FIX_MARKER];
    const { data: updated, error } = await supabaseAdmin
      .from("test_attempts")
      .update({ question_ids: recovered })
      .eq("id", attemptId)
      .eq("user_id", userId)
      .eq("level", "hard")
      .filter("question_ids", "eq", exactArrayFilter(ids))
      .select("question_ids")
      .maybeSingle();

    if (error) throw new Error("تعذّر استعادة محاولات السؤال اليومي.");
    if (updated) return updated.question_ids;

    const { data: latest, error: latestError } = await supabaseAdmin
      .from("test_attempts")
      .select("question_ids")
      .eq("id", attemptId)
      .eq("user_id", userId)
      .single();

    if (latestError || !latest) throw new Error("تعذّر تحديث محاولات السؤال اليومي.");
    if (latest.question_ids[0] !== questionId) {
      throw new Error("تغيّر سؤال التحدي اليومي أثناء تحديث المحاولات.");
    }
    ids = latest.question_ids;
  }

  throw new Error("تعذّرت مزامنة محاولات السؤال اليومي. حدّث الصفحة وحاول مرة أخرى.");
}

async function getOrCreateDailyChallenge(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const attemptId = await dailyAttemptId(userId, cairoDateKey());
  let { data: attempt, error } = await supabaseAdmin
    .from("test_attempts")
    .select("id, user_id, level, question_ids")
    .eq("id", attemptId)
    .maybeSingle();
  if (error) throw new Error("تعذّر تحميل التحدي اليومي.");

  if (!attempt) {
    const candidates = await getHardQuestions();
    if (!candidates.length) throw new Error("لا توجد أسئلة صعبة متاحة حاليًا.");
    const chosen = candidates[Math.floor(Math.random() * candidates.length)]!;
    const { error: insertError } = await supabaseAdmin.from("test_attempts").insert({
      id: attemptId,
      user_id: userId,
      level: "hard",
      question_ids: [chosen.id],
    });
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

  if (
    attempt.user_id !== userId ||
    attempt.level !== "hard" ||
    attempt.question_ids.length < 1 ||
    attempt.question_ids.length > 4
  ) {
    throw new Error("بيانات التحدي اليومي غير صالحة.");
  }

  const questionId = attempt.question_ids[0]!;
  const questionIds = await ensureDailyAttemptMarkers(userId, attemptId, attempt.question_ids);
  if (questionIds[0] !== questionId || questionIds.length > 4) {
    throw new Error("بيانات محاولات التحدي اليومي غير صالحة.");
  }

  const questions = await getHardQuestions();
  const question = questions.find((item) => item.id === questionId);
  if (!question) throw new Error("السؤال اليومي لم يعد متاحًا. حاول تحديث الصفحة.");

  const effectiveQuestionIds = isKnownMisgradedHexagonQuestion(question)
    ? await applyDailyAnswerKeyRecovery(userId, attemptId, questionId, questionIds)
    : questionIds;

  const { data: completedRow, error: completedError } = await supabaseAdmin
    .from("answered_questions")
    .select("id")
    .eq("attempt_id", attemptId)
    .eq("question_id", questionId)
    .maybeSingle();
  if (completedError) throw new Error("تعذّر التحقق من حالة التحدي.");

  const locked = isDailyChallengeLocked(effectiveQuestionIds);
  return {
    attemptId,
    question,
    completed: Boolean(completedRow),
    locked,
    attemptsRemaining: getDailyAttemptsRemaining(effectiveQuestionIds),
  };
}

export const getDailyHardChallenge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { question, completed, locked, attemptsRemaining } = await getOrCreateDailyChallenge(
      context.userId,
    );
    return {
      question: {
        id: question.id,
        lesson: question.lesson,
        text: question.text,
        options: question.options,
        diagrams: question.diagrams ?? [],
      },
      completed,
      locked,
      attemptsRemaining,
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
    const challenge = await getOrCreateDailyChallenge(context.userId);
    const attemptId = challenge.attemptId;

    if (challenge.question.id !== data.questionId) {
      return {
        correct: false,
        completed: false,
        locked: challenge.locked,
        attemptsRemaining: challenge.attemptsRemaining,
        awarded: 0,
        total: null as number | null,
      };
    }

    if (challenge.completed) {
      return {
        correct: true,
        completed: true,
        locked: false,
        attemptsRemaining: challenge.attemptsRemaining,
        awarded: 0,
        total: null as number | null,
      };
    }

    if (challenge.locked) {
      return {
        correct: false,
        completed: false,
        locked: true,
        attemptsRemaining: 0,
        awarded: 0,
        total: null as number | null,
      };
    }

    const question = challenge.question;
    if (question.options[getDailyChallengeAnswerIndex(question)] !== data.selected) {
      const { data: currentAttempt, error: currentAttemptError } = await supabaseAdmin
        .from("test_attempts")
        .select("question_ids")
        .eq("id", attemptId)
        .eq("user_id", context.userId)
        .single();
      if (currentAttemptError || !currentAttempt) {
        throw new Error("تعذّر تحميل حالة محاولاتك.");
      }
      let currentIds = await ensureDailyAttemptMarkers(
        context.userId,
        attemptId,
        currentAttempt.question_ids,
      );

      for (let retry = 0; retry < 3; retry += 1) {
        if (currentIds[0] !== data.questionId || isDailyChallengeLocked(currentIds)) {
          return {
            correct: false,
            completed: false,
            locked: isDailyChallengeLocked(currentIds),
            attemptsRemaining: getDailyAttemptsRemaining(currentIds),
            awarded: 0,
            total: null as number | null,
          };
        }

        const next = consumeDailyWrongAttempt(currentIds);
        const { data: updated, error } = await supabaseAdmin
          .from("test_attempts")
          .update({ question_ids: next.questionIds })
          .eq("id", attemptId)
          .eq("user_id", context.userId)
          .eq("level", "hard")
          .filter("question_ids", "eq", exactArrayFilter(currentIds))
          .select("question_ids")
          .maybeSingle();

        if (error) throw new Error("تعذّر تسجيل المحاولة الخاطئة.");
        if (updated) {
          return {
            correct: false,
            completed: false,
            locked: next.locked,
            attemptsRemaining: next.attemptsRemaining,
            awarded: 0,
            total: null as number | null,
          };
        }

        const { data: latest, error: latestError } = await supabaseAdmin
          .from("test_attempts")
          .select("question_ids")
          .eq("id", attemptId)
          .eq("user_id", context.userId)
          .single();
        if (latestError || !latest) throw new Error("تعذّر تحديث حالة محاولاتك.");
        currentIds = latest.question_ids;
      }

      return {
        correct: false,
        completed: false,
        locked: isDailyChallengeLocked(currentIds),
        attemptsRemaining: getDailyAttemptsRemaining(currentIds),
        awarded: 0,
        total: null as number | null,
      };
    }

    const { data: existing, error: existingError } = await supabaseAdmin
      .from("answered_questions")
      .select("id")
      .eq("attempt_id", attemptId)
      .eq("question_id", data.questionId)
      .maybeSingle();
    if (existingError) throw new Error("تعذّر التحقق من إجابتك.");
    if (existing) {
      return {
        correct: true,
        completed: true,
        locked: false,
        attemptsRemaining: challenge.attemptsRemaining,
        awarded: 0,
        total: null as number | null,
      };
    }

    const { error: insertError } = await supabaseAdmin.from("answered_questions").insert({
      attempt_id: attemptId,
      user_id: context.userId,
      question_id: data.questionId,
      level: "hard",
    });
    if (insertError?.code === "23505") {
      return {
        correct: true,
        completed: true,
        locked: false,
        attemptsRemaining: challenge.attemptsRemaining,
        awarded: 0,
        total: null as number | null,
      };
    }
    if (insertError) throw new Error("تعذّر تسجيل إكمال التحدي.");

    const claims = context.claims as {
      email?: string;
      user_metadata?: { username?: string };
    };
    const username = claims.user_metadata?.username || claims.email?.split("@")[0] || "Member";
    const { data: total, error: awardError } = await supabaseAdmin.rpc("award_points", {
      _attempt_id: attemptId,
      _user_id: context.userId,
      _question_id: data.questionId,
      _points: 20,
      _username: username,
    });
    if (awardError) {
      await supabaseAdmin
        .from("answered_questions")
        .delete()
        .eq("attempt_id", attemptId)
        .eq("question_id", data.questionId)
        .eq("user_id", context.userId);
      throw new Error("تعذّر إضافة نقاط التحدي. حاول مرة أخرى.");
    }

    return {
      correct: true,
      completed: true,
      locked: false,
      attemptsRemaining: challenge.attemptsRemaining,
      awarded: 20,
      total: total as number,
    };
  });
