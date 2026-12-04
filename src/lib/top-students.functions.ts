import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const BUCKET = "curriculum-content";
const FILE_PATH = "top-students.json";
const tipSchema = z.string().min(1).max(3000);
const sectionSchema = z.object({
  title: z.string().min(1).max(200),
  range: z.string().max(50),
  intro: z.string().max(1000).optional(),
  tips: z.array(tipSchema).max(100),
});
const contentSchema = z.array(sectionSchema).min(1).max(20);

export const getTopStudentsContent = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: bucket } = await supabaseAdmin.storage.getBucket(BUCKET);
  if (!bucket) return null;
  const { data, error } = await supabaseAdmin.storage.from(BUCKET).download(FILE_PATH);
  if (error || !data) return null;
  try {
    return contentSchema.parse(JSON.parse(await data.text()));
  } catch {
    throw new Error("تعذّر قراءة محتوى صفحة ازاي تبقى من الأوائل.");
  }
});

export const teacherSaveTopStudentsContent = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        content: contentSchema,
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
        fileSizeLimit: 1024 * 1024,
        allowedMimeTypes: ["application/json"],
      });
      if (error) throw new Error("تعذّر تجهيز مساحة حفظ المحتوى.");
    } else if (bucketError) {
      throw new Error("تعذّر الوصول إلى مساحة حفظ المحتوى.");
    }
    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(FILE_PATH, new Blob([JSON.stringify(data.content)], { type: "application/json" }), {
        contentType: "application/json",
        cacheControl: "60",
        upsert: true,
      });
    if (error) throw new Error("تعذّر حفظ التعديلات.");
    return { ok: true };
  });
