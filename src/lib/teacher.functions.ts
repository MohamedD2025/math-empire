import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

const tokenSchema = z.object({ token: z.string().min(10).max(200) });

export const teacherLogin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().max(100) }).parse(d))
  .handler(async ({ data }) => {
    const { safeEqual, sign } = await import("./teacher-auth.server");
    const { clientKey, isLocked, registerFailure, clearFailures } = await import("./rate-limit.server");
    const key = await clientKey();
    if (isLocked(key)) return { ok: false as const, locked: true as const };
    const code = process.env["TEACHER_CODE"];
    if (!code || !safeEqual(data.code, code)) {
      registerFailure(key);
      await new Promise((resolve) => setTimeout(resolve, 600));
      return { ok: false as const, locked: false as const };
    }
    const secret = process.env["TEACHER_TOKEN_SECRET"];
    if (!secret) throw new Error("Teacher authorization is not configured");
    clearFailures(key);
    const exp = String(Date.now() + TOKEN_TTL_MS);
    return { ok: true as const, token: `${exp}.${sign(`teacher:${exp}`, secret)}` };
  });

async function listAllUsers() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const users: { id: string; email?: string; user_metadata?: Record<string, unknown> }[] = [];
  for (let page = 1; page < 100; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return users;
}

export const teacherListStudents = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const users = await listAllUsers();
    const { data: pts, error } = await supabaseAdmin.from("user_points").select("user_id, points");
    if (error) throw error;
    const map = new Map((pts ?? []).map((p) => [p.user_id, p.points]));
    const rows = users
      .map((u) => ({
        user_id: u.id,
        username: String(u.user_metadata?.["username"] || u.email?.split("@")[0] || "Member"),
        points: map.get(u.id) ?? 0,
      }))
      .sort((a, b) => b.points - a.points || a.username.localeCompare(b.username));
    let rank = 0;
    return rows.map((r, i) => {
      if (i === 0 || r.points !== rows[i - 1]!.points) rank = i + 1;
      return { ...r, rank };
    });
  });

async function deleteStudent(uid: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const tables = [
    "community_poll_votes", "community_votes", "community_helpful", "community_reports",
    "community_replies", "community_posts", "feedback", "point_awards", "test_attempts",
    "user_points", "answered_questions", "test_results", "mody_messages", "mody_conversations",
    "consultation_continuations", "consultations",
  ] as const;
  for (const t of tables) {
    const { error } = await supabaseAdmin.from(t).delete().eq("user_id", uid);
    if (error) throw error;
  }
  const bucket = supabaseAdmin.storage.from("community-files");
  for (;;) {
    const { data: files } = await bucket.list(uid, { limit: 1000 });
    if (!files?.length) break;
    await bucket.remove(files.map((f) => `${uid}/${f.name}`));
    if (files.length < 1000) break;
  }
  const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
  if (error) throw error;
}

export const teacherDeleteStudent = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenSchema.extend({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    await deleteStudent(data.userId);
    return { ok: true };
  });

export const teacherDeleteAll = createServerFn({ method: "POST" })
  .inputValidator((d) => tokenSchema.extend({ confirm: z.literal("حذف الجميع") }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const users = await listAllUsers();
    for (const u of users) await deleteStudent(u.id);
    return { ok: true, count: users.length };
  });
