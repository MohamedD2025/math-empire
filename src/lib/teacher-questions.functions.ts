import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { UNIT_LESSONS } from "./unit-lessons";
import { QuestionDiagramSchema, DiagramRegionSchema } from "./question-diagrams";

const Level = z.enum(["easy", "medium", "hard"]);
const Unit = z.number().int().min(1).max(4);
const Question = z.object({
  lesson: z.string().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(300)).length(4),
  answer: z.number().int().min(0).max(3),
  diagrams: z.array(QuestionDiagramSchema).max(12).default([]),
});
export type ExtractedQuestion = z.infer<typeof Question>;

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
/** Normalizes model output so Arabic text and math render aligned (math always inside backticks). */
function clean(t: string) {
  return t
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .replace(/\$\$?([^$]+)\$\$?/g, "`$1`")
    .replace(/\\\(|\\\)/g, "`")
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^}]*)\}/g, "√($1)")
    .replace(/\\(cdot|times)/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\(left|right)/g, "")
    .replace(/``/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const SCHEMA = {
  name: "questions",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["questions"],
    properties: {
      questions: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
            required: ["lesson", "text", "options", "answer", "has_diagram", "diagram_regions"],
          properties: {
            lesson: { type: "string" },
            text: { type: "string" },
            options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
            answer: { type: "integer", minimum: 0, maximum: 3 },
            has_diagram: { type: "boolean" },
            diagram_regions: {
              type: "array", maxItems: 12,
              items: { type: "object", additionalProperties: false,
                required: ["x", "y", "width", "height", "alt"],
                properties: {
                  x: { type: "number", minimum: 0, maximum: 1000 },
                  y: { type: "number", minimum: 0, maximum: 1000 },
                  width: { type: "number", minimum: 1, maximum: 1000 },
                  height: { type: "number", minimum: 1, maximum: 1000 },
                  alt: { type: "string" },
                },
              },
            },
          },
        },
      },
    },
  },
};

const LEVEL_AR = { easy: "سهل", medium: "متوسط", hard: "صعب" } as const;

/** Reads an uploaded image/PDF and extracts multiple-choice questions (nothing is saved yet). */
export const teacherExtractQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        unit: Unit,
        level: Level,
        fileName: z.string().max(255),
        file: z.string().max(3_800_000).regex(/^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    // Question extraction uses the Gemini Interactions API directly.
    // Keep the API key server-side; prefer the dedicated Gemini secret, with
    // the existing Gemini AI_API_KEY as a compatibility fallback.
    const apiKey = process.env["GEMINI_API_KEY"] || process.env["AI_API_KEY"];
    if (!apiKey) {
      throw new Error("خدمة استخراج الأسئلة غير مهيأة. أضف GEMINI_API_KEY في إعدادات Vercel.");
    }
    const model = process.env["GEMINI_MODEL"] || "gemini-3.8-flash";
    const lessons = UNIT_LESSONS[data.unit];
    if (!lessons?.length) throw new Error("الوحدة غير متاحة.");
    const isPdf = data.file.startsWith("data:application/pdf");
    const prompt = `أنت خبير في رياضيات الصف الثالث الإعدادي (مصر). مهمتك: استخراج أسئلة الاختيار من متعدد من الملف المرفق بدقة تامة.

خطوات العمل:
1. اقرأ الملف كاملًا بعناية، سطرًا بسطر، بما فيه الرسومات والجداول والأسس والكسور.
2. انقل نص كل سؤال كما هو حرفيًا (صحح الأخطاء الإملائية الواضحة فقط). لا تخترع أسئلة غير موجودة.
3. لو السؤال له اختيارات في الملف، انسخها كما هي وبنفس الترتيب. لو أقل من 4 أو بلا اختيارات (مثل "أكمل" أو "أوجد")، كوّن اختيارات معقولة حتى تصبح 4 بالضبط، منها واحدة فقط صحيحة، والباقي أخطاء شائعة للطلاب.
4. حل كل سؤال بنفسك بدقة وتحقق من الحل بالتعويض، ثم ضع رقم الاختيار الصحيح في answer (من 0 إلى 3). لو الإجابة المعلّمة في الملف تختلف عن حلك، اعتمد الحل الرياضي الصحيح.
5. تجاهل فقط السؤال غير المقروء أو ناقص البيانات. لا تتجاهل أي سؤال بسبب وجود رسم.
6. لكل سؤال يحتوي على شكل هندسي، مستوى إحداثي، رسم بياني إحصائي، جدول، خط أعداد أو شكل ضمن الاختيارات: ضع has_diagram=true وحدد كل الرسومات التابعة له في diagram_regions. احفظ الرسم الأصلي ولا تخترع رسمًا بديلًا ولا تستنتج أبعادًا أو تسميات غير موجودة.
7. الإحداثيات نسبية للصورة كاملة من 0 إلى 1000؛ نقطة الأصل أعلى اليسار، x لليمين و y لأسفل. x,y موضع أعلى يسار المستطيل و width,height حجمه (وليست نهاية المستطيل). ضم كل أسماء النقاط والأرقام والعلامات والزوايا وتدريج المحاور والأسهم داخل المستطيل، بهامش مناسب. alt وصف قصير أمين للرسم بدون كشف الحل. إذا تشاركت أسئلة في نفس الرسم أرفقه بكل سؤال. إن تعذر تحديد حدوده بدقة استخدم كامل الصورة x=0,y=0,width=1000,height=1000 ولا تسقطه. للسؤال بلا رسوم has_diagram=false و diagram_regions=[].

قواعد الكتابة (مهمة جدًا لمحاذاة العربي مع الإنجليزي):
- النص العربي يُكتب عاديًا، وكل تعبير رياضي (متغيرات، معادلات، أرقام داخل معادلة) يوضع بين علامتي \` مثل: أوجد قيمة \`x\` إذا كان \`2x + 3 = 7\`
- استخدم x, y, a, b (وليس س أو ص)، والأرقام 0-9 فقط (وليس ٠-٩).
- الأسس: x² أو x^3، الكسور: (x+1)/(x-2)، الجذور: √x، الزوايا: 30°، الضرب ×.
- ممنوع LaTeX أو $ أو \\frac أو \\sqrt.
- الاختيارات: الاختيار الرياضي يُكتب بدون علامات \` (مثل: x + 2)، والاختيار العربي يُكتب عربيًا.

الدرس: اختر الأنسب من هذه القائمة فقط وانسخه حرفيًا: ${lessons.join(" | ")}
المستوى المطلوب: ${LEVEL_AR[data.level]}.

أعد JSON فقط.`;
    const separator = data.file.indexOf(";base64,");
    const mimeType = separator > 5 ? data.file.slice(5, separator) : "";
    const base64 = separator >= 0 ? data.file.slice(separator + 8) : "";
    if (
      !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(mimeType) ||
      !/^[A-Za-z0-9+/=]+$/.test(base64)
    ) {
      throw new Error("صيغة الملف غير مدعومة. اختر صورة JPG أو PNG أو WEBP أو PDF.");
    }
    const mediaPart = mimeType === "application/pdf"
      ? { type: "document", data: base64, mime_type: "application/pdf" }
      : { type: "image", data: base64, mime_type: mimeType };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90_000);
    let res: Response;
    try {
      res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
          "Api-Revision": "2026-05-20",
        },
        body: JSON.stringify({
          model,
          store: false,
          input: [
            { type: "text", text: prompt },
            mediaPart,
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: SCHEMA.schema,
          },
        }),
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new Error("استغرق استخراج الأسئلة وقتًا طويلًا. جرّب صفحة واحدة أو صورة أوضح.");
      }
      throw new Error("تعذّر الاتصال بخدمة Gemini. تحقق من الإنترنت وحاول مرة أخرى.");
    } finally {
      clearTimeout(timeout);
    }

    const payload = await res.json().catch(() => null) as {
      error?: { message?: string; status?: string };
      status?: string;
      steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
    } | null;
    if (!res.ok) {
      const providerMessage = payload?.error?.message;
      console.error("Question extraction Gemini API error", res.status, payload?.error?.status ?? "unknown");
      if (res.status === 401 || res.status === 403) {
        throw new Error("مفتاح Gemini غير صالح أو لا يملك صلاحية استخراج الأسئلة.");
      }
      if (res.status === 429) {
        throw new Error("وصلت خدمة Gemini إلى حد الطلبات مؤقتًا. انتظر قليلًا ثم حاول مرة أخرى.");
      }
      if (res.status === 413) {
        throw new Error("صورة الصفحة كبيرة جدًا. قلّل دقة الصورة أو ارفع صفحات أقل.");
      }
      if (res.status >= 500) {
        throw new Error("خدمة Gemini مشغولة حاليًا. جرّب مرة أخرى بعد قليل.");
      }
      throw new Error(providerMessage || `تعذّر استخراج الأسئلة (HTTP ${res.status}).`);
    }

    const raw = (payload?.steps ?? [])
      .filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text ?? "")
      .join("\\n");
    if (!raw.trim()) {
      throw new Error(
        payload?.status === "in_progress"
          ? "Gemini لم يُكمل استخراج الأسئلة. جرّب صفحة واحدة في كل مرة."
          : "لم تُرجع خدمة Gemini نصًا يمكن قراءته. جرّب صورة أوضح.",
      );
    }
    const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    let list: unknown[] = [];
    try {
      list = (JSON.parse(json) as { questions?: unknown[] }).questions ?? [];
    } catch {
      throw new Error("تعذّر استخراج الأسئلة من الملف.");
    }
    const Extracted = Question.extend({ has_diagram: z.boolean(), diagram_regions: z.array(z.unknown()) });
    let fullPageFallbacks = 0;
    const questions = list
      .map((q) => Extracted.safeParse(q))
      .filter((r) => r.success)
      .map((r) => ({
        lesson: lessons.find((l) => l === r.data.lesson.trim() || r.data.lesson.startsWith(l.split(" ")[0] ?? l)) ?? lessons[0] ?? "",
        text: clean(r.data.text),
        options: r.data.options.map((o) => clean(o).replace(/^`(.*)`$/, "$1")),
        answer: r.data.answer,
        diagram_regions: (() => {
          const regions = r.data.diagram_regions.map((d) => DiagramRegionSchema.safeParse(d));
          if ((r.data.has_diagram && !regions.length) || regions.some((d) => !d.success)) {
            fullPageFallbacks++;
            return [{ x: 0, y: 0, width: 1000, height: 1000, alt: "الرسم الأصلي في صفحة السؤال" }];
          }
          return regions.flatMap((d) => d.success ? [d.data] : []);
        })(),
      }))
      .filter((q, i, all) => new Set(q.options).size === 4 && all.findIndex((x) => x.text === q.text) === i);
    return { questions, fullPageFallbacks };
  });

/** Saves reviewed questions into the chosen unit and level. */
export const teacherSaveQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ token: z.string().min(10).max(200), unit: Unit, level: Level, questions: z.array(Question).min(1).max(100) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const lessons = UNIT_LESSONS[data.unit];
    if (!lessons?.length) throw new Error("الوحدة غير متاحة.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rows = data.questions.map((q) => ({
      unit: data.unit,
      level: data.level,
      lesson: lessons.includes(q.lesson) ? q.lesson : lessons[0] ?? "",
      text: q.text,
      options: q.options,
      answer: q.answer,
      diagrams: q.diagrams,
    }));
    const { error } = await supabaseAdmin.from("teacher_questions").insert(rows);
    if (error) throw new Error("تعذّر حفظ الأسئلة.");
    return { added: rows.length };
  });

export const teacherListQuestions = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, unit, level, lesson, text, diagrams")
      .order("id", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const teacherDeleteQuestion = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(10).max(200), id: z.number().int() }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("teacher_questions").delete().eq("id", data.id);
    return { ok: true };
  });
