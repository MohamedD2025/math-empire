import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { UNIT_LESSONS } from "./unit-lessons";
import { bytesMatchExt, extOf, MIME_BY_EXT } from "./community-files";

export const LESSON_EXT = ["pdf", "doc", "docx", "ppt", "pptx", "png", "jpg", "jpeg"] as const;
const Token = z.string().min(10).max(200);
const FileRef = z.object({
  path: z.string().min(3).max(300),
  name: z.string().min(1).max(255),
  size: z.number().int().nonnegative(),
});
const isLesson = (l: string) => Object.values(UNIT_LESSONS).some((ls) => ls.includes(l));
const unitOf = (l: string) =>
  Number(Object.entries(UNIT_LESSONS).find(([, ls]) => ls.includes(l))![0]);

export const teacherListLessons = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: Token }).parse(d))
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
  .validator((d) =>
    z
      .object({ token: Token, name: z.string().min(1).max(255), data: z.string().max(14_500_000) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const ext = extOf(data.name);
    if (!(LESSON_EXT as readonly string[]).includes(ext)) throw new Error("نوع الملف غير مدعوم.");
    const bytes = Uint8Array.from(atob(data.data.replace(/^data:[^,]*,/, "")), (c) =>
      c.charCodeAt(0),
    );
    if (!bytes.length || bytes.length > 10 * 1024 * 1024)
      throw new Error("الملف أكبر من 10 ميجابايت.");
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
  .validator((d) =>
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
    const { data: old } = await supabaseAdmin
      .from("lesson_contents")
      .select("files")
      .eq("lesson", data.lesson)
      .maybeSingle();
    const keep = new Set(data.files.map((f) => f.path));
    const removed = ((old?.files ?? []) as { path: string }[])
      .map((f) => f.path)
      .filter((p) => !keep.has(p));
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

/**
 * Creates short-lived image/file URLs only for files already linked to this published lesson.
 * The bucket is private, so signing happens with the server-only service-role client.
 */
export const signLessonFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        lesson: z.string().min(1).max(200),
        paths: z.array(z.string().min(1).max(300)).max(30),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const requestedPaths = [...new Set(data.paths)];
    if (!requestedPaths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { data: row, error } = await context.supabase
      .from("lesson_contents")
      .select("files")
      .eq("lesson", data.lesson)
      .maybeSingle();
    if (error) throw new Error("تعذّر التحقق من ملفات الدرس.");

    const savedPaths = new Set(
      (Array.isArray(row?.files) ? row.files : []).flatMap((file) => {
        if (!file || typeof file !== "object" || Array.isArray(file)) return [];
        const path = (file as { path?: unknown }).path;
        return typeof path === "string" ? [path] : [];
      }),
    );
    const paths = requestedPaths.filter((path) => savedPaths.has(path));
    if (!paths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: signingError } = await supabaseAdmin.storage
      .from("lesson-files")
      .createSignedUrls(paths, 3600);
    if (signingError) throw new Error("تعذّر تجهيز صور الدرس.");

    return {
      urls: (files ?? []).flatMap((file) =>
        file.path && file.signedUrl ? [{ path: file.path, signedUrl: file.signedUrl }] : [],
      ),
    };
  });

export const teacherDeleteLesson = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: Token, lesson: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: old } = await supabaseAdmin
      .from("lesson_contents")
      .select("files")
      .eq("lesson", data.lesson)
      .maybeSingle();
    await supabaseAdmin.from("lesson_contents").delete().eq("lesson", data.lesson);
    const paths = ((old?.files ?? []) as { path: string }[]).map((f) => f.path);
    if (paths.length) await supabaseAdmin.storage.from("lesson-files").remove(paths);
    return { ok: true };
  });
