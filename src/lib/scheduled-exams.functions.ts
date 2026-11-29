import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

const Level = z.enum(["easy", "medium", "hard"]);
const Token = z.string().min(10).max(200);
const GRACE_MS = 30_000;

type StoredQ = { id: number; text: string; options: string[]; answer: number; diagrams?: Json[] };

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}
async function verifyTeacher(token: string) {
  const { verifyToken } = await import("./teacher-auth.server");
  verifyToken(token, process.env["TEACHER_TOKEN_SECRET"]);
}

/** Teacher creates an exam; questions are frozen at creation time. */
export const teacherCreateExam = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: Token,
        title: z.string().trim().min(1).max(200),
        unit: z.number().int().min(1).max(4),
        level: Level,
        count: z.number().int().min(1).max(50),
        durationMinutes: z.number().int().min(1).max(600),
        startsAt: z.string().datetime(),
        endsAt: z.string().datetime(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    await verifyTeacher(data.token);
    if (new Date(data.endsAt) <= new Date(data.startsAt)) throw new Error("وقت النهاية لازم يكون بعد وقت البداية.");
    const { EASY_BANK, MEDIUM_BANK, HARD_BANK } = await import("./test-bank");
    const banks = { easy: EASY_BANK, medium: MEDIUM_BANK, hard: HARD_BANK };
    const db = await admin();
    const { data: extra } = await db
      .from("teacher_questions")
      .select("id, text, options, answer, diagrams")
      .eq("unit", data.unit)
      .eq("level", data.level);
    const pool: StoredQ[] = [
      ...banks[data.level].filter((q) => q.lesson.startsWith(`${data.unit}-`)),
      ...((extra ?? []) as unknown as StoredQ[]),
    ];
    if (!pool.length) throw new Error("مفيش أسئلة في الوحدة والمستوى دول.");
    const questions = shuffle(pool)
      .slice(0, data.count)
      .map((q) => {
        const order = shuffle([0, 1, 2, 3]);
        return { id: q.id, text: q.text, diagrams: (q.diagrams ?? []) as Json[], options: order.map((o) => q.options[o] ?? ""), answer: order.indexOf(q.answer) };
      });
    const { error } = await db.from("scheduled_exams").insert({
      title: data.title,
      unit: data.unit,
      level: data.level,
      duration_minutes: data.durationMinutes,
      starts_at: data.startsAt,
      ends_at: data.endsAt,
      questions,
    });
    if (error) throw new Error("تعذّر إنشاء الامتحان.");
    return { count: questions.length };
  });

export const teacherListExams = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: Token }).parse(d))
  .handler(async ({ data }) => {
    await verifyTeacher(data.token);
    const db = await admin();
    const { data: exams } = await db
      .from("scheduled_exams")
      .select("id, title, unit, level, duration_minutes, starts_at, ends_at, questions")
      .order("starts_at", { ascending: false });
    const { data: attempts } = await db.from("scheduled_exam_attempts").select("exam_id, submitted_at");
    return (exams ?? []).map((e) => {
      const mine = (attempts ?? []).filter((a) => a.exam_id === e.id);
      return {
        id: e.id, title: e.title, unit: e.unit, level: e.level, duration_minutes: e.duration_minutes,
        starts_at: e.starts_at, ends_at: e.ends_at,
        questionCount: Array.isArray(e.questions) ? e.questions.length : 0,
        started: mine.length, submitted: mine.filter((a) => a.submitted_at).length,
      };
    });
  });

export const teacherDeleteExam = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: Token, id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await verifyTeacher(data.token);
    const db = await admin();
    await db.from("scheduled_exams").delete().eq("id", data.id);
    return { ok: true };
  });

/** Student: exams that haven't closed yet, plus ones already taken. */
export const listMyExams = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const since = new Date(Date.now() - 7 * 864e5).toISOString();
    const { data: exams } = await db
      .from("scheduled_exams")
      .select("id, title, unit, level, duration_minutes, starts_at, ends_at, questions")
      .gte("ends_at", since)
      .order("starts_at", { ascending: true });
    const { data: attempts } = await db
      .from("scheduled_exam_attempts")
      .select("exam_id, started_at, submitted_at, score, correct_count, total")
      .eq("user_id", context.userId);
    return {
      now: new Date().toISOString(),
      exams: (exams ?? []).map((e) => {
        const a = (attempts ?? []).find((x) => x.exam_id === e.id) ?? null;
        return {
          id: e.id, title: e.title, unit: e.unit, level: e.level, duration_minutes: e.duration_minutes,
          starts_at: e.starts_at, ends_at: e.ends_at,
          questionCount: Array.isArray(e.questions) ? e.questions.length : 0,
          attempt: a,
        };
      }).filter((e) => e.attempt || new Date(e.ends_at).getTime() > Date.now()),
    };
  });

function deadlineOf(startedAt: string, durationMin: number, endsAt: string) {
  return Math.min(new Date(startedAt).getTime() + durationMin * 60_000, new Date(endsAt).getTime());
}

/** Student starts (or resumes) an exam; answers are never sent to the browser. */
export const startExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ examId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: exam } = await db.from("scheduled_exams").select("*").eq("id", data.examId).maybeSingle();
    if (!exam) throw new Error("الامتحان مش موجود.");
    const now = Date.now();
    if (now < new Date(exam.starts_at).getTime()) throw new Error("الامتحان لسه مبدأش.");
    let { data: attempt } = await db
      .from("scheduled_exam_attempts")
      .select("started_at, submitted_at, answers")
      .eq("exam_id", exam.id).eq("user_id", context.userId).maybeSingle();
    if (attempt?.submitted_at) throw new Error("انت سلّمت الامتحان ده قبل كده.");
    if (!attempt) {
      if (now >= new Date(exam.ends_at).getTime()) throw new Error("الامتحان انتهى.");
      const { data: row, error } = await db
        .from("scheduled_exam_attempts")
        .insert({ exam_id: exam.id, user_id: context.userId })
        .select("started_at, submitted_at, answers").single();
      if (error || !row) throw new Error("تعذّر بدء الامتحان.");
      attempt = row;
    }
    const qs = (exam.questions as unknown as StoredQ[]) ?? [];
    return {
      title: exam.title,
      deadline: new Date(deadlineOf(attempt.started_at, exam.duration_minutes, exam.ends_at)).toISOString(),
      now: new Date().toISOString(),
      questions: qs.map((q) => ({ id: q.id, text: q.text, options: q.options, diagrams: q.diagrams ?? [] })),
    };
  });

/** Student submits; grading happens on the server. */
export const submitExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ examId: z.string().uuid(), answers: z.array(z.number().int().min(-1).max(3)).max(50) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: exam } = await db.from("scheduled_exams").select("*").eq("id", data.examId).maybeSingle();
    if (!exam) throw new Error("الامتحان مش موجود.");
    const { data: attempt } = await db
      .from("scheduled_exam_attempts")
      .select("id, started_at, submitted_at, score, correct_count, total")
      .eq("exam_id", exam.id).eq("user_id", context.userId).maybeSingle();
    if (!attempt) throw new Error("لازم تبدأ الامتحان الأول.");
    const qs = (exam.questions as unknown as StoredQ[]) ?? [];
    if (attempt.submitted_at) {
      return { score: attempt.score ?? 0, correct: attempt.correct_count ?? 0, total: attempt.total ?? qs.length, correctAnswers: qs.map((q) => q.answer) };
    }
    const late = Date.now() > deadlineOf(attempt.started_at, exam.duration_minutes, exam.ends_at) + GRACE_MS;
    const answers = late ? qs.map(() => -1) : qs.map((_, i) => data.answers[i] ?? -1);
    const correct = qs.filter((q, i) => answers[i] === q.answer).length;
    const score = qs.length ? Math.round((correct / qs.length) * 100) : 0;
    await db.from("scheduled_exam_attempts").update({
      submitted_at: new Date().toISOString(), answers, score, correct_count: correct, total: qs.length,
    }).eq("id", attempt.id);
    return { score, correct, total: qs.length, correctAnswers: qs.map((q) => q.answer) };
  });
