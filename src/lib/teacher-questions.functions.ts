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

const GEMINI_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          lesson: { type: "string" },
          text: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          answer: { type: "integer" },
          has_diagram: { type: "boolean" },
          diagram_regions: {
            type: "array",
            items: {
              type: "object",
              properties: {
                x: { type: "number" },
                y: { type: "number" },
                width: { type: "number" },
                height: { type: "number" },
                alt: { type: "string" },
              },
              required: ["x", "y", "width", "height", "alt"],
            },
          },
        },
        required: ["lesson", "text", "options", "answer", "has_diagram", "diagram_regions"],
      },
    },
  },
  required: ["questions"],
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
    const prompt = `أنت خبير في قراءة أوراق امتحانات رياضيات الصف الثالث الإعدادي في مصر.
مهمتك الأساسية هي نسخ كل سؤال ظاهر في الصورة المرفقة إلى نص عربي/رياضي واضح، وليس تلخيص الصفحة أو اختيار بعض الأسئلة.

قاعدة إلزامية للاكتمال:
- امسح الصورة من أعلى لأسفل وبالترتيب، ولا تتوقف بعد أول سؤالين أو ثلاثة.
- استخرج كل سؤال ظاهر بالكامل داخل هذه الصورة. غالبًا تحتوي الصورة على عدة أسئلة؛ لا تفترض عددًا محددًا ولا تضع حدًا صغيرًا للنتيجة.
- كل سؤال مستقل يجب أن يكون عنصرًا مستقلًا داخل questions.
- لا تدمج سؤالين في سؤال واحد، ولا تحذف سؤالًا لأنه يشترك مع سؤال آخر في رسم.
- انسخ نص السؤال كاملًا في text كحروف فعلية قابلة للتحرير والنسخ، وليس كإشارة إلى الصورة أو وصف لها. انسخ كل سطر تابع للسؤال.
- ضع نصوص الاختيارات الأربعة في options منفصلة وبترتيبها الأصلي. لا تضع الاختيارات داخل text فقط.
- إذا كان جزء من السؤال أو اختيار غير مقروء، انسخ الجزء الواضح ولا تخترع النص المفقود، واكتب أقرب نص ممكن.
- إذا ظهر رقم السؤال، حافظ عليه في بداية text مثل "سؤال ٥:".

خطوات العمل:
1. اقرأ الملف كاملًا بعناية، سطرًا بسطر، بما فيه الرسومات والجداول والأسس والكسور.
2. انقل نص كل سؤال كما هو حرفيًا (صحح الأخطاء الإملائية الواضحة فقط). لا تخترع أسئلة غير موجودة.
3. لو السؤال له اختيارات في الملف، انسخها كما هي وبنفس الترتيب. لو أقل من 4 أو بلا اختيارات (مثل "أكمل" أو "أوجد")، كوّن اختيارات معقولة حتى تصبح 4 بالضبط، منها واحدة فقط صحيحة، والباقي أخطاء شائعة للطلاب.
4. حل كل سؤال بنفسك بدقة وتحقق من الحل بالتعويض، ثم ضع رقم الاختيار الصحيح في answer (من 0 إلى 3). لو الإجابة المعلّمة في الملف تختلف عن حلك، اعتمد الحل الرياضي الصحيح.
5. تجاهل فقط السؤال غير المقروء أو ناقص البيانات. لا تتجاهل أي سؤال بسبب وجود رسم.
6. لكل سؤال يحتوي على شكل هندسي، مستوى إحداثي، رسم بياني إحصائي، جدول، خط أعداد أو شكل ضمن الاختيارات: ضع has_diagram=true وحدد كل الرسومات التابعة له في diagram_regions. احفظ الرسم الأصلي ولا تخترع رسمًا بديلًا ولا تستنتج أبعادًا أو تسميات غير موجودة.
7. الإحداثيات نسبية للصورة المرفقة نفسها من 0 إلى 1000؛ نقطة الأصل أعلى اليسار، x لليمين و y لأسفل. x,y موضع أعلى يسار المستطيل و width,height حجمه. ضم كل أسماء النقاط والأرقام والعلامات والزوايا وتدريج المحاور والأسهم داخل المستطيل. إذا تشاركت أسئلة في نفس الرسم أرفقه بكل سؤال. إن تعذر تحديد حدوده بدقة استخدم كامل الصورة x=0,y=0,width=1000,height=1000 ولا تسقط الرسم. للسؤال بلا رسوم has_diagram=false و diagram_regions=[].

قواعد الكتابة (مهمة جدًا لمحاذاة العربي مع الإنجليزي):
- النص العربي يُكتب عاديًا، وكل تعبير رياضي (متغيرات، معادلات، أرقام داخل معادلة) يوضع بين علامتي \` مثل: أوجد قيمة \`x\` إذا كان \`2x + 3 = 7\`
- استخدم x, y, a, b (وليس س أو ص)، والأرقام 0-9 فقط (وليس ٠-٩).
- الأسس: x² أو x^3، الكسور: (x+1)/(x-2)، الجذور: √x، الزوايا: 30°، الضرب ×.
- ممنوع LaTeX أو $ أو \\frac أو \\sqrt.
- الاختيارات: الاختيار الرياضي يُكتب بدون علامات \` (مثل: x + 2)، والاختيار العربي يُكتب عربيًا.

الدرس: اختر الأنسب من هذه القائمة فقط وانسخه حرفيًا: ${lessons.join(" | ")}
المستوى المطلوب: ${LEVEL_AR[data.level]}.

قبل إنهاء الإجابة، أعد فحص الصورة مرة أخيرة وعدّ كل بدايات الأسئلة الظاهرة. تأكد أن questions يحتوي على كل هذه الأسئلة، لا عينة منها. أعد JSON فقط.`;
    const separator = data.file.indexOf(";base64,");
    const mimeType = separator > 5 ? data.file.slice(5, separator) : "";
    const base64 = separator >= 0 ? data.file.slice(separator + 8) : "";
    if (
      !["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(mimeType) ||
      !/^[A-Za-z0-9+/=]+$/.test(base64)
    ) {
      throw new Error("صيغة الملف غير مدعومة. اختر صورة JPG أو PNG أو WEBP أو PDF.");
    }
    const mediaPart = {
      inline_data: {
        mime_type: mimeType,
        data: base64,
      },
    };

    // Use the standard Gemini generateContent endpoint for extraction, with
    // bounded retries and a lightweight stable-model fallback for transient 5xx.
    const primaryModel = process.env["GEMINI_MODEL"] || "gemini-3.8-flash";
    const models = [...new Set([primaryModel, "gemini-3.5-flash-lite"])];
    let raw = "";
    let lastStatus = 0;
    let lastProviderMessage = "";

    for (const modelName of models) {
      let modelSucceeded = false;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 75_000);
        let response: Response;
        try {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify({
                contents: [{
                  role: "user",
                  parts: [
                    { text: prompt },
                    mediaPart,
                  ],
                }],
                generationConfig: {
                  responseMimeType: "application/json",
                  responseJsonSchema: GEMINI_RESPONSE_SCHEMA,
                  temperature: 0.1,
                  maxOutputTokens: 16384,
                },
              }),
              signal: controller.signal,
            },
          );
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") {
            lastProviderMessage = "Gemini timed out";
            lastStatus = 408;
          } else {
            lastProviderMessage = error instanceof Error ? error.message : "Network error";
            lastStatus = 0;
          }
          clearTimeout(timeout);
          if (attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 1200));
            continue;
          }
          break;
        } finally {
          clearTimeout(timeout);
        }

        const payload = await response.json().catch(() => null) as {
          error?: { message?: string; status?: string };
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
            finishReason?: string;
          }>;
          promptFeedback?: { blockReason?: string };
        } | null;

        if (response.ok) {
          raw = (payload?.candidates?.[0]?.content?.parts ?? [])
            .map((part) => part.text ?? "")
            .join("\n")
            .trim();

          if (raw) {
            modelSucceeded = true;
            break;
          }

          const finishReason = payload?.candidates?.[0]?.finishReason;
          if (finishReason === "MAX_TOKENS") {
            throw new Error("الإجابة طويلة جدًا. جرّب رفع صفحة واحدة في كل مرة.");
          }
          if (payload?.promptFeedback?.blockReason) {
            throw new Error("لم تستطع خدمة Gemini معالجة هذا الملف. جرّب صورة أوضح أو ملفًا آخر.");
          }
          throw new Error("لم تُرجع خدمة Gemini أسئلة قابلة للقراءة. جرّب صفحة أوضح.");
        }

        lastStatus = response.status;
        lastProviderMessage = payload?.error?.message ?? payload?.error?.status ?? "Unknown provider error";
        console.error(
          "Question extraction Gemini request failed",
          JSON.stringify({ status: lastStatus, model: modelName, attempt: attempt + 1, providerStatus: payload?.error?.status ?? "unknown" }),
        );

        if (response.status === 401 || response.status === 403) {
          throw new Error("مفتاح Gemini غير صالح أو لا يملك صلاحية استخراج الأسئلة.");
        }
        if (response.status === 413) {
          throw new Error("صورة الصفحة كبيرة جدًا. قلّل دقة الصورة أو ارفع صفحات أقل.");
        }
        if (response.status === 400) {
          throw new Error("Gemini رفض صيغة الطلب. جرّب صورة JPG/PNG واضحة، أو أبلغنا بالخطأ لو استمر.");
        }
        if (![408, 429, 500, 502, 503, 504].includes(response.status)) {
          throw new Error(`تعذّر استخراج الأسئلة (HTTP ${response.status}). ${lastProviderMessage}`);
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }

      if (modelSucceeded) break;
    }

    if (!raw) {
      console.error(
        "Question extraction Gemini unavailable after retries",
        JSON.stringify({ status: lastStatus, providerMessage: lastProviderMessage.slice(0, 300) }),
      );
      if (lastStatus === 429) {
        throw new Error("وصلت خدمة Gemini إلى حد الطلبات المؤقت. انتظر دقيقة ثم حاول مرة أخرى.");
      }
      if (lastStatus === 408) {
        throw new Error("استغرق استخراج الأسئلة وقتًا طويلًا. جرّب صفحة واحدة أو صورة أصغر.");
      }
      if (lastStatus >= 500 || lastStatus === 0) {
        throw new Error("Gemini غير متاح مؤقتًا حتى بعد تجربة موديل بديل. جرّب مرة أخرى بعد دقيقة.");
      }
      throw new Error("تعذّر استخراج الأسئلة من الملف.");
    }

    const json = raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1);
    let list: unknown[] = [];
    try {
      list = (JSON.parse(json) as { questions?: unknown[] }).questions ?? [];
    } catch {
      throw new Error("تعذّر استخراج الأسئلة من الملف.");
    }
    const Candidate = z.object({
      lesson: z.unknown().optional(),
      text: z.unknown().optional(),
      options: z.unknown().optional(),
      answer: z.unknown().optional(),
      has_diagram: z.unknown().optional(),
      diagram_regions: z.unknown().optional(),
    }).passthrough();

    let fullPageFallbacks = 0;
    let omittedCandidates = 0;
    const seen = new Set<string>();
    const questions = list.flatMap((item) => {
      const parsed = Candidate.safeParse(item);
      const candidate = parsed.success ? parsed.data : null;
      if (!candidate || typeof candidate.text !== "string" || !candidate.text.trim()) {
        omittedCandidates += 1;
        return [];
      }

      const text = clean(candidate.text);
      const key = text.toLocaleLowerCase("ar").replace(/[^\p{L}\p{N}]/gu, "");
      if (!key || seen.has(key)) return [];
      seen.add(key);

      const reviewNotes: string[] = [];
      const rawOptions = Array.isArray(candidate.options) ? candidate.options : [];
      let options = rawOptions
        .filter((option): option is string => typeof option === "string")
        .map((option) => clean(option).replace(/^\`(.*)\`$/, "$1"))
        .filter(Boolean);

      if (options.length !== 4) {
        reviewNotes.push("راجع الاختيارات: لم يتم استخراج أربعة اختيارات كاملة.");
      }
      if (options.length > 4) options = options.slice(0, 4);
      while (options.length < 4) options.push("اختيار غير مقروء — اكتبه هنا");

      const answer = typeof candidate.answer === "number" &&
        Number.isInteger(candidate.answer) && candidate.answer >= 0 && candidate.answer <= 3
        ? candidate.answer
        : 0;
      if (typeof candidate.answer !== "number" ||
          !Number.isInteger(candidate.answer) || candidate.answer < 0 || candidate.answer > 3) {
        reviewNotes.push("راجع الإجابة الصحيحة وحددها من القائمة.");
      }

      const rawLesson = typeof candidate.lesson === "string" ? candidate.lesson.trim() : "";
      const lesson = lessons.find(
        (entry) => entry === rawLesson || rawLesson.startsWith(entry.split(" ")[0] ?? entry),
      ) ?? lessons[0] ?? "";
      if (!rawLesson || !lessons.some((entry) => entry === rawLesson || rawLesson.startsWith(entry.split(" ")[0] ?? entry))) {
        reviewNotes.push("راجع تصنيف الدرس.");
      }

      const rawRegions = Array.isArray(candidate.diagram_regions) ? candidate.diagram_regions : [];
      const regions = rawRegions.map((region) => DiagramRegionSchema.safeParse(region));
      let diagram_regions = regions.flatMap((region) => region.success ? [region.data] : []);
      const hasDiagram = candidate.has_diagram === true;
      if ((hasDiagram && !diagram_regions.length) || regions.some((region) => !region.success)) {
        fullPageFallbacks += 1;
        diagram_regions = [{ x: 0, y: 0, width: 1000, height: 1000, alt: "راجع الرسم الأصلي في جزء الصفحة" }];
        reviewNotes.push("راجع الرسم المرفق للتأكد من احتوائه على كل العلامات والأرقام.");
      }

      return [{
        lesson,
        text,
        options,
        answer,
        diagram_regions,
        reviewNotes,
      }];
    });

    return { questions, fullPageFallbacks, omittedCandidates };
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
