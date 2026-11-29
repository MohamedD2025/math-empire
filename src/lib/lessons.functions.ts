import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UNIT_LESSONS } from "./unit-lessons";
import { bytesMatchExt, extOf, MIME_BY_EXT } from "./community-files";

export const LESSON_EXT = ["pdf", "doc", "docx", "ppt", "pptx", "png", "jpg", "jpeg"] as const;
const Token = z.string().min(10).max(200);
const FileRef = z.object({ path: z.string().min(3).max(300), name: z.string().min(1).max(255), size: z.number().int().nonnegative() });
const isLesson = (l: string) => Object.values(UNIT_LESSONS).some((ls) => ls.includes(l));
const unitOf = (l: string) => Number(Object.entries(UNIT_LESSONS).find(([, ls]) => ls.includes(l))![0]);

export const teacherListLessons = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: Token }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("lesson_contents").select("*");
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

/** Uploads one file (base64) to private storage after checking type, size and real file signature. */
export const teacherUploadLessonFile = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ token: Token, name: z.string().min(1).max(255), data: z.string().max(14_500_000) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const ext = extOf(data.name);
    if (!(LESSON_EXT as readonly string[]).includes(ext)) throw new Error("نوع الملف غير مدعوم.");
    const bytes = Uint8Array.from(atob(data.data.replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0));
    if (!bytes.length || bytes.length > 10 * 1024 * 1024) throw new Error("الملف أكبر من 10 ميجابايت.");
    if (!bytesMatchExt(bytes.slice(0, 8), ext)) throw new Error("محتوى الملف لا يطابق نوعه.");
    const path = `${crypto.randomUUID()}.${ext}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage
      .from("lesson-files")
      .upload(path, bytes, { contentType: MIME_BY_EXT[ext] ?? "application/octet-stream" });
    if (error) throw new Error("تعذّر رفع الملف.");
    return { path, name: data.name, size: bytes.length };
  });

export const teacherSaveLesson = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: Token,
        lesson: z.string().min(1).max(200),
        title: z.string().trim().max(200),
        body: z.string().max(20000),
        files: z.array(FileRef).max(30),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    if (!isLesson(data.lesson)) throw new Error("درس غير موجود.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: old } = await supabaseAdmin.from("lesson_contents").select("files").eq("lesson", data.lesson).maybeSingle();
    const keep = new Set(data.files.map((f) => f.path));
    const removed = ((old?.files ?? []) as { path: string }[]).map((f) => f.path).filter((p) => !keep.has(p));
    const { error } = await supabaseAdmin.from("lesson_contents").upsert({
      lesson: data.lesson,
      unit: unitOf(data.lesson),
      title: data.title,
      body: data.body,
      files: data.files,
      updated_at: new Date().toISOString(),
    });
    if (error) throw new Error("تعذّر حفظ الدرس.");
    if (removed.length) await supabaseAdmin.storage.from("lesson-files").remove(removed);
    return { ok: true };
  });

export const teacherDeleteLesson = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: Token, lesson: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: old } = await supabaseAdmin.from("lesson_contents").select("files").eq("lesson", data.lesson).maybeSingle();
    await supabaseAdmin.from("lesson_contents").delete().eq("lesson", data.lesson);
    const paths = ((old?.files ?? []) as { path: string }[]).map((f) => f.path);
    if (paths.length) await supabaseAdmin.storage.from("lesson-files").remove(paths);
    return { ok: true };
  });
