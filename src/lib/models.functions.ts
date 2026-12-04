import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "guidance-models";
const FILE_PATH = "current.pdf";
const MAX_BYTES = 50 * 1024 * 1024;

export const getGuidanceModel = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: bucket, error: bucketError } = await supabaseAdmin.storage.getBucket(BUCKET);
  if (bucketError || !bucket) return null;
  const { data: files, error } = await supabaseAdmin.storage
    .from(BUCKET)
    .list("", { limit: 10, search: FILE_PATH });
  if (error) throw new Error("تعذّر تحميل النموذج الاسترشادي.");
  const file = files?.find((item) => item.name === FILE_PATH);
  if (!file) return null;
  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(FILE_PATH);
  const version = encodeURIComponent(file.updated_at ?? file.created_at ?? String(Date.now()));
  return { name: "النموذج الاسترشادي.pdf", url: data.publicUrl + "?v=" + version };
});

export const prepareGuidanceModelUpload = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        fileSize: z.number().int().positive().max(MAX_BYTES),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: bucket, error: bucketError } = await supabaseAdmin.storage.getBucket(BUCKET);
    if (!bucket) {
      const { error } = await supabaseAdmin.storage.createBucket(BUCKET, {
        public: true,
        fileSizeLimit: MAX_BYTES,
        allowedMimeTypes: ["application/pdf"],
      });
      if (error) throw new Error("تعذّر تجهيز مساحة تخزين النماذج.");
    } else if (bucketError) throw new Error("تعذّر الوصول إلى مساحة تخزين النماذج.");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(FILE_PATH, { upsert: true });
    if (error || !signed) throw new Error("تعذّر بدء رفع النموذج.");
    return { path: signed.path, token: signed.token, bucket: BUCKET };
  });

export const teacherDeleteGuidanceModel = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.storage.from(BUCKET).remove([FILE_PATH]);
    if (error) throw new Error("تعذّر حذف النموذج.");
    return { ok: true };
  });

export const teacherDeleteAllGuidanceModels = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: bucket, error: bucketError } = await supabaseAdmin.storage.getBucket(BUCKET);
    if (bucketError || !bucket) return { ok: true, count: 0 };

    const names: string[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data: files, error } = await supabaseAdmin.storage
        .from(BUCKET)
        .list("", { limit: 1000, offset });
      if (error) throw new Error("تعذّر قراءة ملفات النماذج.");
      names.push(...(files ?? []).filter((file) => Boolean(file.id)).map((file) => file.name));
      if (!files || files.length < 1000) break;
    }

    for (let i = 0; i < names.length; i += 100) {
      const { error } = await supabaseAdmin.storage.from(BUCKET).remove(names.slice(i, i + 100));
      if (error) throw new Error("تعذّر حذف كل ملفات النماذج.");
    }
    return { ok: true, count: names.length };
  });
