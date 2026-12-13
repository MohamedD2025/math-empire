import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getConfiguredGeminiApiKeys,
  RetryableGeminiKeyError,
  withGeminiKeyRotation,
} from "./gemini-key-rotation";
import { UNIT_LESSONS } from "./unit-lessons";
import { QuestionDiagramSchema, DiagramRegionSchema } from "./question-diagrams";

const Level = z.enum(["easy", "medium", "hard"]);
const LEVEL_AR = { easy: "سهل", medium: "متوسط", hard: "صعب" } as const;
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

const QUESTION_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          lesson: { type: "string" },
          text: { type: "string" },
          options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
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
    detected_question_count: { type: "integer" },
    unreadable_question_count: { type: "integer" },
  },
  required: ["questions", "detected_question_count", "unreadable_question_count"],
};

const COUNT_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    detected_question_count: { type: "integer" },
    unreadable_question_count: { type: "integer" },
  },
  required: ["detected_question_count", "unreadable_question_count"],
};

const ExtractedQuestionOutput = Question.extend({
  has_diagram: z.boolean(),
  diagram_regions: z.array(z.unknown()),
});

const GeminiPageOutput = z.object({
  questions: z.array(z.unknown()),
  detected_question_count: z.number().int().nonnegative().optional(),
  unreadable_question_count: z.number().int().nonnegative().optional(),
});

const GeminiCountOutput = z.object({
  detected_question_count: z.number().int().nonnegative(),
  unreadable_question_count: z.number().int().nonnegative(),
});

type ParsedGeminiPage = {
  questions: z.infer<typeof ExtractedQuestionOutput>[];
  detectedQuestionCount: number;
  unreadableQuestionCount: number;
  invalidQuestionCount: number;
};

async function callGeminiForQuestionPage(
  apiKeys: string[],
  model: string,
  imageDataUrl: string,
  prompt: string,
  schema: typeof QUESTION_OUTPUT_SCHEMA | typeof COUNT_OUTPUT_SCHEMA,
  maxOutputTokens: number,
): Promise<string> {
  return withGeminiKeyRotation(apiKeys, (apiKey) =>
    callGeminiForQuestionPageWithKey(apiKey, model, imageDataUrl, prompt, schema, maxOutputTokens),
  );
}

async function callGeminiForQuestionPageWithKey(
  apiKey: string,
  model: string,
  imageDataUrl: string,
  prompt: string,
  schema: typeof QUESTION_OUTPUT_SCHEMA | typeof COUNT_OUTPUT_SCHEMA,
  maxOutputTokens: number,
): Promise<string> {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(imageDataUrl);
  if (!match) throw new Error("تعذّر تجهيز صورة الصفحة لإرسالها إلى Gemini.");

  // Match MODY's Gemini model first, then use Google's lighter Flash-Lite model
  // when that model's per-model quota is exhausted.
  const models = [...new Set([model, "gemini-3.5-flash-lite"])];
  let lastStatus = 0;
  let lastProviderMessage = "";

  for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
    const currentModel = models[modelIndex]!;
    let response: Response;
    try {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(currentModel) +
          ":generateContent",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }, { inline_data: { mime_type: match[1], data: match[2] } }],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              responseJsonSchema: schema,
              maxOutputTokens,
              thinkingConfig: { thinkingLevel: "LOW" },
            },
          }),
          signal: AbortSignal.timeout(120_000),
        },
      );
    } catch (error) {
      console.error("Gemini question extraction connection error", currentModel, error);
      if (modelIndex < models.length - 1) continue;
      throw new RetryableGeminiKeyError("تعذّر الاتصال بخدمة Gemini. حاول مرة أخرى.");
    }

    const responseText = await response.text();
    if (!response.ok) {
      let providerMessage = "";
      try {
        const errorPayload = JSON.parse(responseText) as {
          error?: { message?: string; status?: string; details?: unknown[] };
        };
        providerMessage = errorPayload.error?.message ?? "";
      } catch {
        providerMessage = responseText.slice(0, 300);
      }

      lastStatus = response.status;
      lastProviderMessage = providerMessage;
      console.error(
        "Gemini question extraction API error",
        JSON.stringify({
          model: currentModel,
          status: response.status,
          body: responseText.slice(0, 1200),
        }),
      );

      if (
        modelIndex < models.length - 1 &&
        (response.status === 429 ||
          response.status === 404 ||
          [500, 502, 503, 504].includes(response.status))
      ) {
        console.warn("Question extraction switching Gemini model", models[modelIndex + 1]);
        continue;
      }

      if (response.status === 401 || response.status === 403) {
        throw new RetryableGeminiKeyError(
          "مفتاح Gemini غير صالح أو لا يملك صلاحية استخدام النموذج.",
        );
      }
      if (response.status === 429) {
        throw new RetryableGeminiKeyError(
          "حصة Gemini وصلت إلى الحد المتاح في النموذجين المستخدمين. انتظر تجدد الحصة أو راجع حدود المشروع في Google AI Studio.",
        );
      }
      if (response.status === 404) {
        throw new RetryableGeminiKeyError(
          "نموذج Gemini المحدد غير متاح. راجع GEMINI_MODEL أو AI_CHAT_MODEL في إعدادات Vercel.",
        );
      }
      if ([500, 502, 503, 504].includes(response.status)) {
        throw new RetryableGeminiKeyError(
          "خدمة Gemini مشغولة مؤقتًا على النماذج المتاحة. حاول مرة أخرى بعد قليل.",
        );
      }
      throw new Error(
        providerMessage
          ? "رفض Gemini طلب استخراج الأسئلة: " + providerMessage
          : "تعذّر استخراج الأسئلة من Gemini (" + response.status + ").",
      );
    }

    let payload: unknown;
    try {
      payload = JSON.parse(responseText);
    } catch {
      throw new Error("أعاد Gemini استجابة غير مفهومة. حاول مرة أخرى.");
    }

    const root = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
    const candidates = Array.isArray(root["candidates"]) ? root["candidates"] : [];
    const firstCandidate =
      candidates[0] && typeof candidates[0] === "object"
        ? (candidates[0] as Record<string, unknown>)
        : {};
    if (firstCandidate["finishReason"] === "MAX_TOKENS") {
      throw new Error(
        "انتهت مساحة الرد قبل اكتمال الأسئلة. قلّل عدد صفحات الملف أو ارفع كل صفحة بصورة منفصلة.",
      );
    }

    const candidateContent =
      firstCandidate["content"] && typeof firstCandidate["content"] === "object"
        ? (firstCandidate["content"] as Record<string, unknown>)
        : {};
    const parts = Array.isArray(candidateContent["parts"]) ? candidateContent["parts"] : [];
    const textParts = parts.flatMap((part) => {
      if (!part || typeof part !== "object") return [];
      const item = part as Record<string, unknown>;
      return item["thought"] === true || typeof item["text"] !== "string" ? [] : [item["text"]];
    });

    const output = textParts.join("\n").trim();
    if (!output) {
      const blockReason =
        root["promptFeedback"] && typeof root["promptFeedback"] === "object"
          ? (root["promptFeedback"] as Record<string, unknown>)["blockReason"]
          : null;
      if (blockReason)
        throw new Error("تعذّر تحليل الصورة بسبب قيود قراءة المحتوى. جرّب صورة أوضح.");
      throw new Error("لم يُرجع Gemini نص الأسئلة. حاول مرة أخرى.");
    }
    console.info("Question extraction completed with Gemini", currentModel);
    return output;
  }

  console.error("Gemini question extraction models exhausted", lastStatus, lastProviderMessage);
  throw new Error("تعذّر على نماذج Gemini المتاحة معالجة الصورة حاليًا.");
}

function parseJsonObject(raw: string): unknown {
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("تعذّر قراءة بيانات الأسئلة التي أرجعها Gemini.");
  try {
    return JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new Error("تعذّر استخراج الأسئلة بصيغة JSON سليمة.");
  }
}

function parseGeminiPageOutput(raw: string): ParsedGeminiPage {
  const parsed = GeminiPageOutput.safeParse(parseJsonObject(raw));
  if (!parsed.success) throw new Error("تنسيق الأسئلة المستخرجة غير مكتمل. حاول مرة أخرى.");

  const questions: ParsedGeminiPage["questions"] = [];
  let invalidQuestionCount = 0;
  for (const item of parsed.data.questions) {
    const question = ExtractedQuestionOutput.safeParse(item);
    if (question.success) questions.push(question.data);
    else invalidQuestionCount += 1;
  }

  return {
    questions,
    detectedQuestionCount: Math.max(
      parsed.data.detected_question_count ?? 0,
      parsed.data.questions.length,
      questions.length,
    ),
    unreadableQuestionCount: parsed.data.unreadable_question_count ?? 0,
    invalidQuestionCount,
  };
}

function normalizeQuestionForDuplicateCheck(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (digit) => String(AR_DIGITS.indexOf(digit)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function questionDuplicateKey(question: { text: string; options: string[] }): string {
  const textKey = normalizeQuestionForDuplicateCheck(question.text);
  const optionsKey = question.options.map(normalizeQuestionForDuplicateCheck).sort().join("|");
  return textKey + "::" + optionsKey;
}

function deduplicateModelQuestions<T extends { text: string; options: string[] }>(items: T[]) {
  const seen = new Set<string>();
  const questions: T[] = [];
  for (const item of items) {
    const textKey = normalizeQuestionForDuplicateCheck(item.text);
    const optionsKey = item.options.map(normalizeQuestionForDuplicateCheck).sort().join("|");
    const key = textKey + "::" + optionsKey;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    questions.push(item);
  }
  return { questions, duplicatesRemoved: items.length - questions.length };
}

/** Reads an uploaded image/PDF page and extracts every multiple-choice question with Gemini. */
export const teacherExtractQuestions = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        unit: Unit,
        level: Level,
        fileName: z.string().max(255),
        file: z
          .string()
          .max(15_000_000)
          .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);

    // Use the same five-key Gemini rotation configuration as MODY.
    const apiKeys = getConfiguredGeminiApiKeys(process.env);
    if (apiKeys.length === 0) {
      throw new Error("مفاتيح Gemini غير مضبوطة في إعدادات Vercel. أضف GEMINI_API_KEY.");
    }
    const model = (
      process.env["GEMINI_MODEL"] ||
      process.env["AI_CHAT_MODEL"] ||
      "gemini-flash-latest"
    ).trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
      throw new Error("قيمة GEMINI_MODEL غير صالحة في إعدادات Vercel.");
    }

    const lessons = UNIT_LESSONS[data.unit];
    if (!lessons?.length) throw new Error("الوحدة غير متاحة.");

    const commonInstructions = [
      "أنت متخصص في قراءة أوراق امتحانات الرياضيات للصف الثالث الإعدادي في مصر.",
      "مهمتك استخراج الأسئلة الموجودة فعليًا في صورة الصفحة، لا تأليف أسئلة جديدة.",
      "",
      "قواعد الاستخراج:",
      "1. افحص الصورة كاملة من أعلى لأسفل ومن اليمين لليسار قبل كتابة أي سؤال. لا تتوقف بعد أول سؤالين أو ثلاثة؛ أكمل حتى آخر الصفحة وآخر سؤال ظاهر.",
      "2. استخرج كل سؤال مستقل ظاهر في الصفحة وبنفس ترتيبه. السؤال المرقم أو الذي له بداية مستقلة يُعد سؤالًا مستقلًا. لا تعد الاختيارات أو الفروع التابعة للسؤال نفسه أسئلة منفصلة.",
      "3. لا تكرر السؤال نفسه. إذا ظهر السؤال نفسه مرتين في الصورة، أخرجه مرة واحدة فقط.",
      "4. انقل نص السؤال بأمانة وبأقرب صياغة ممكنة للنص الأصلي. لا تختصر نص السؤال ولا تحذف شرطًا أو رقمًا أو رمزًا أو وحدة قياس.",
      "5. لو السؤال له اختيارات، انقلها بنفس الترتيب. لو أقل من أربعة أو بلا اختيارات، أنشئ الاختيارات الناقصة حتى يصبح العدد أربعة بالضبط، مع إجابة صحيحة واحدة فقط.",
      "6. حل كل سؤال بدقة، وتحقق من الإجابة، ثم اجعل answer رقم الاختيار الصحيح بداية من صفر: 0 أو 1 أو 2 أو 3.",
      "7. لا تخترع سؤالًا أو رقمًا غير موجود. تجاهل فقط السؤال الذي لا يمكن قراءته إطلاقًا أو الذي لا تكفي بياناته، وعدّه في unreadable_question_count.",
      "8. detected_question_count هو العدد الكلي للأسئلة المستقلة المختلفة الظاهرة في الصورة، بما فيها غير المقروءة. unreadable_question_count هو عدد الأسئلة التي تعذر استخراجها، وهو جزء من العدد الكلي.",
      "9. اختر الدرس الأنسب من القائمة التالية فقط، وانسخه حرفيًا: " + lessons.join(" | "),
      "10. المستوى المطلوب: " + LEVEL_AR[data.level] + ".",
      "",
      "تنسيق النص والرياضيات:",
      "- اجعل نص السؤال والاختيارات نصًا واضحًا قابلًا للعرض والنسخ، وليس صورة أو HTML.",
      "- النص العربي عادي. ضع كل تعبير رياضي أو متغير أو معادلة بين علامتي ` مثل: أوجد قيمة `x` إذا كان `2x + 3 = 7`.",
      "- استخدم x و y و a و b والأرقام 0-9. اكتب الأسس مثل `x^2` أو `x^3`، والكسور مثل `(x+1)/(x-2)`، والجذور مثل `√x`، والضرب × والزوايا 30°.",
      "- لا تستخدم LaTeX أو \\frac أو \\sqrt أو علامات الدولار.",
      "- الاختيارات الرياضية لا تضع حولها backticks داخل JSON؛ التطبيق سيعرضها بشكل صحيح.",
      "",
      "الرسومات والصور:",
      "- لكل سؤال يحتوي على شكل هندسي أو رسم بياني أو جدول أو خط أعداد أو شكل ضمن الاختيارات، اجعل has_diagram=true وحدد كل منطقة رسم تابعة له في diagram_regions.",
      "- الإحداثيات من 0 إلى 1000 بالنسبة للصورة كاملة؛ نقطة الأصل أعلى اليسار. x و y موضع أعلى يسار الرسم، و width و height حجمه.",
      "- ضم الشكل الهندسي كاملًا من أوله لآخره، وكل الرؤوس والأضلاع والخطوط والأقواس والعلامات وأسماء النقاط والأرقام وقياسات الأضلاع والزوايا وتدريج المحاور والأسهم.",
      "- لا تجعل حدود المنطقة تمر فوق أي جزء من الرسم أو الكتابة المرتبطة به. وسّع المستطيل حول الرسم واترك فراغًا أبيض واضحًا من كل الجهات؛ لا تستخدم قصًا ضيقًا حول الخطوط فقط.",
      "- لو الرسم قريب من حافة الصفحة أو متداخل مع نص السؤال، ضم كل العناصر المرتبطة به حتى لو كانت المنطقة أوسع من الرسم نفسه.",
      "- اجعل alt وصفًا أمينًا قصيرًا للرسم، ولا تكشف الحل.",
      "- إذا اشترك سؤالان في الرسم نفسه، أرفق الرسم بكل سؤال منهما.",
      "- إذا كان الرسم موجودًا لكن حدوده غير واضحة، استخدم كامل الصورة: x=0 و y=0 و width=1000 و height=1000. لا تسقط الرسم.",
      "- للسؤال بلا رسم استخدم has_diagram=false و diagram_regions=[].",
      "",
      "اسم الملف: " + data.fileName + ".",
      "أعد JSON فقط دون أي مقدمة أو شرح خارج JSON.",
    ].join("\n");

    const firstRaw = await callGeminiForQuestionPage(
      apiKeys,
      model,
      data.file,
      commonInstructions,
      QUESTION_OUTPUT_SCHEMA,
      14_000,
    );
    const first = parseGeminiPageOutput(firstRaw);

    let mergedQuestions = [...first.questions];
    let targetCount = Math.max(
      first.detectedQuestionCount,
      mergedQuestions.length + first.unreadableQuestionCount,
    );

    // Use one targeted completion pass only when the reported total exceeds the usable list.
    for (let attempt = 0; attempt < 1; attempt += 1) {
      const uniqueBefore = deduplicateModelQuestions(mergedQuestions).questions;
      const missingBefore = Math.max(0, targetCount - uniqueBefore.length);
      if (missingBefore === 0) break;

      const alreadyFound = uniqueBefore.map((question, index) => ({
        number: index + 1,
        text: question.text,
        options: question.options,
      }));
      const supplementPrompt =
        commonInstructions +
        "\n\nمراجعة استكمال إلزامية: العدد الكلي الذي رصده فحص الصفحة هو " +
        targetCount +
        " سؤالًا مختلفًا.\nتم استخراج الأسئلة التالية بالفعل، فلا تكرر أيًا منها:\n" +
        JSON.stringify(alreadyFound) +
        "\nأعد فحص الصورة كاملة وابحث عن الأسئلة التي لم تظهر في القائمة السابقة فقط. أعد الأسئلة الناقصة في questions فقط." +
        "\nيجب أن يظل detected_question_count هو العدد الكلي في الصفحة (" +
        targetCount +
        ")، وليس عدد الأسئلة الناقصة." +
        "\nإذا وجدت سؤالًا واضحًا لم يرد في القائمة، أضفه كاملًا. لا تكرر سؤالًا موجودًا لمجرد اختلاف بسيط في المسافات أو علامات الترقيم." +
        "\nلا تعتبر السؤال مفقودًا لمجرد وجود رسم؛ استخرج نصه وحدد الرسم في diagram_regions.";

      const supplementRaw = await callGeminiForQuestionPage(
        apiKeys,
        model,
        data.file,
        supplementPrompt,
        QUESTION_OUTPUT_SCHEMA,
        14_000,
      );
      const supplement = parseGeminiPageOutput(supplementRaw);
      mergedQuestions = [...mergedQuestions, ...supplement.questions];
      targetCount = Math.max(
        targetCount,
        supplement.detectedQuestionCount,
        mergedQuestions.length + supplement.unreadableQuestionCount,
      );
    }

    const deduplicated = deduplicateModelQuestions(mergedQuestions);
    let fullPageFallbacks = 0;
    const finalQuestions = deduplicated.questions.map((question) => ({
      lesson:
        lessons.find(
          (lesson) =>
            lesson === question.lesson.trim() ||
            question.lesson.startsWith(lesson.split(" ")[0] ?? lesson),
        ) ??
        lessons[0] ??
        "",
      text: clean(question.text),
      options: question.options.map((option) => clean(option).replace(/^`(.*)`$/, "$1")),
      answer: question.answer,
      diagram_regions: (() => {
        const regions = question.diagram_regions.map((region) =>
          DiagramRegionSchema.safeParse(region),
        );
        if (
          (question.has_diagram && !regions.length) ||
          regions.some((region) => !region.success)
        ) {
          fullPageFallbacks += 1;
          return [{ x: 0, y: 0, width: 1000, height: 1000, alt: "الرسم الأصلي في صفحة السؤال" }];
        }
        return regions.flatMap((region) => (region.success ? [region.data] : []));
      })(),
    }));

    // The final list size is the decisive completeness check. A prior unreadable
    // count must not block saving when the retry successfully recovered those questions.
    const missingQuestionCount = Math.max(0, targetCount - finalQuestions.length);

    return {
      questions: finalQuestions,
      fullPageFallbacks,
      detectedQuestionCount: targetCount,
      missingQuestionCount,
      duplicatesRemoved: deduplicated.duplicatesRemoved,
    };
  });

const TEXT_QUESTION_OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          lesson: { type: "string" },
          text: { type: "string" },
          options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 },
          answer: { type: "integer" },
        },
        required: ["lesson", "text", "options", "answer"],
      },
    },
  },
  required: ["questions"],
};

const GeneratedTextQuestion = z.object({
  lesson: z.string().trim().min(1).max(200),
  text: z.string().trim().min(1).max(2000),
  options: z.array(z.string().trim().min(1).max(300)).length(4),
  answer: z.number().int().min(0).max(3),
});

async function callGeminiForTextQuestionBatch(
  apiKeys: string[],
  model: string,
  prompt: string,
): Promise<string> {
  return withGeminiKeyRotation(apiKeys, async (apiKey) => {
    const models = [...new Set([model, "gemini-3.5-flash-lite"])];
    for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
      const currentModel = models[modelIndex]!;
      let response: Response;
      try {
        response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            encodeURIComponent(currentModel) +
            ":generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: "application/json",
                responseJsonSchema: TEXT_QUESTION_OUTPUT_SCHEMA,
                maxOutputTokens: 10_000,
                thinkingConfig: { thinkingLevel: "LOW" },
              },
            }),
            signal: AbortSignal.timeout(90_000),
          },
        );
      } catch (error) {
        console.error("Gemini manual question generation connection error", currentModel, error);
        if (modelIndex < models.length - 1) continue;
        throw new RetryableGeminiKeyError("تعذّر الاتصال بخدمة توليد الأسئلة. حاول مرة أخرى.");
      }

      const responseText = await response.text();
      if (!response.ok) {
        let providerMessage = "";
        try {
          const payload = JSON.parse(responseText) as { error?: { message?: string } };
          providerMessage = payload.error?.message ?? "";
        } catch {
          providerMessage = responseText.slice(0, 300);
        }

        if (
          modelIndex < models.length - 1 &&
          (response.status === 429 ||
            response.status === 404 ||
            [500, 502, 503, 504].includes(response.status))
        ) {
          continue;
        }
        if (response.status === 401 || response.status === 403) {
          throw new RetryableGeminiKeyError(
            "مفتاح Gemini غير صالح أو لا يملك صلاحية استخدام النموذج.",
          );
        }
        if (response.status === 429) {
          throw new RetryableGeminiKeyError("حصة Gemini ممتلئة حاليًا. جرّب مرة أخرى بعد قليل.");
        }
        if ([500, 502, 503, 504].includes(response.status)) {
          throw new RetryableGeminiKeyError("خدمة Gemini مشغولة مؤقتًا. حاول مرة أخرى.");
        }
        throw new Error(
          providerMessage
            ? "رفض Gemini طلب توليد الاختيارات: " + providerMessage
            : "تعذّر توليد الاختيارات (" + response.status + ").",
        );
      }

      let payload: unknown;
      try {
        payload = JSON.parse(responseText);
      } catch {
        throw new Error("أعاد Gemini استجابة غير مفهومة أثناء توليد الاختيارات.");
      }
      const root =
        payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
      const candidates = Array.isArray(root["candidates"]) ? root["candidates"] : [];
      const candidate =
        candidates[0] && typeof candidates[0] === "object"
          ? (candidates[0] as Record<string, unknown>)
          : {};
      if (candidate["finishReason"] === "MAX_TOKENS") {
        throw new Error("الرد طويل جدًا. قلّل عدد الأسئلة في هذه الدفعة وحاول مرة أخرى.");
      }
      const candidateContent =
        candidate["content"] && typeof candidate["content"] === "object"
          ? (candidate["content"] as Record<string, unknown>)
          : {};
      const parts = Array.isArray(candidateContent["parts"]) ? candidateContent["parts"] : [];
      const output = parts
        .flatMap((part) => {
          if (!part || typeof part !== "object") return [];
          const item = part as Record<string, unknown>;
          return item["thought"] === true || typeof item["text"] !== "string" ? [] : [item["text"]];
        })
        .join("\n")
        .trim();
      if (!output) throw new Error("لم يُرجع Gemini اختيارات للأسئلة. حاول مرة أخرى.");
      return output;
    }
    throw new RetryableGeminiKeyError("تعذّر استخدام نماذج Gemini المتاحة حاليًا.");
  });
}

/**
 * Generates four choices and identifies the correct answer for each supplied
 * text-only question. Requests are deliberately limited to ten questions so
 * the teacher UI can process arbitrarily large lists in small sequential batches.
 */
export const teacherGenerateTextQuestions = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        unit: Unit,
        level: Level,
        questions: z.array(z.string().trim().min(1).max(2000)).min(1).max(10),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);

    const apiKeys = getConfiguredGeminiApiKeys(process.env);
    if (apiKeys.length === 0) {
      throw new Error("مفاتيح Gemini غير مضبوطة في إعدادات Vercel.");
    }
    const model = (
      process.env["GEMINI_MODEL"] ||
      process.env["AI_CHAT_MODEL"] ||
      "gemini-flash-latest"
    ).trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
      throw new Error("قيمة GEMINI_MODEL غير صالحة في إعدادات Vercel.");
    }

    const lessons = UNIT_LESSONS[data.unit];
    if (!lessons?.length) throw new Error("الوحدة غير متاحة.");
    const prompt = [
      "أنت مدرس رياضيات خبير متخصص في منهج الرياضيات للصف الثالث الإعدادي في مصر.",
      "ستصلك مجموعة أسئلة نصية. أنشئ لكل سؤال أربعة اختيارات فقط، وحدد رقم الاختيار الصحيح بعد حل السؤال والتحقق منه.",
      "قواعد إلزامية:",
      "1. أعد نفس عدد الأسئلة وبنفس الترتيب تمامًا. لا تحذف سؤالًا ولا تدمج سؤالين ولا تضف سؤالًا جديدًا.",
      "2. حافظ على معنى ونص السؤال الأصلي، ولا تغيّر الأرقام أو المعطيات أو المطلوب.",
      "3. اجعل هناك اختيار صحيح واحد فقط، وثلاثة مشتتات معقولة وغير مكررة. لا تجعل الإجابات كلها متشابهة.",
      "4. حل السؤال بنفسك قبل تعيين answer. answer هو فهرس الإجابة الصحيحة ويبدأ من صفر: 0 أو 1 أو 2 أو 3.",
      "5. اختر اسم الدرس من القائمة التالية فقط واكتبه حرفيًا: " + lessons.join(" | "),
      "6. المستوى المطلوب: " +
        LEVEL_AR[data.level] +
        ". اجعل المشتتات مناسبة للمستوى دون تغيير المطلوب العلمي.",
      "7. اكتب نصوص الاختيارات بوضوح وباختصار. استخدم × و ÷ و √، واكتب الأسس مثل x^2. لا تستخدم LaTeX ولا HTML.",
      "8. لا تضف تفسيرًا أو حلًا أو نصًا خارج JSON.",
      "الأسئلة الأصلية بالترتيب:",
      JSON.stringify(data.questions.map((text, index) => ({ number: index + 1, text }))),
      'أعد JSON مطابقًا لهذا الشكل: {"questions":[{"lesson":"اسم الدرس من القائمة","text":"نص السؤال نفسه","options":["اختيار 1","اختيار 2","اختيار 3","اختيار 4"],"answer":0}]}',
      "يجب أن يحتوي questions على " + data.questions.length + " عناصر بالضبط.",
    ].join("\n");

    const raw = await callGeminiForTextQuestionBatch(apiKeys, model, prompt);
    const parsed = z.object({ questions: z.array(z.unknown()) }).safeParse(parseJsonObject(raw));
    if (!parsed.success) {
      throw new Error("تنسيق الأسئلة والاختيارات المولدة غير صحيح. حاول مرة أخرى.");
    }

    const generated = parsed.data.questions.map((item) => GeneratedTextQuestion.safeParse(item));
    if (generated.some((item) => !item.success)) {
      throw new Error("بعض الاختيارات المولدة غير مكتملة. أعد توليد هذه الدفعة.");
    }
    if (generated.length !== data.questions.length) {
      throw new Error("عدد الأسئلة التي جهزها Gemini لا يطابق عدد الأسئلة المدخلة. أعد المحاولة.");
    }

    return generated.map((result) => {
      if (!result.success) throw new Error("تعذّر التحقق من أحد الأسئلة.");
      const question = result.data;
      const options = question.options.map((option) => clean(option));
      if (new Set(options.map((option) => option.toLocaleLowerCase())).size !== 4) {
        throw new Error("تم إنشاء اختيارات متكررة لأحد الأسئلة. أعد توليد الدفعة.");
      }
      return {
        lesson: lessons.includes(question.lesson) ? question.lesson : lessons[0]!,
        text: clean(question.text),
        options,
        answer: question.answer,
        diagrams: [],
      };
    });
  });

/** Saves reviewed questions into the chosen unit and level. */
export const teacherSaveQuestions = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        unit: Unit,
        level: Level,
        questions: z.array(Question).min(1).max(100),
      })
      .parse(d),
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
      lesson: lessons.includes(q.lesson) ? q.lesson : (lessons[0] ?? ""),
      text: q.text,
      options: q.options,
      answer: q.answer,
      diagrams: q.diagrams,
    }));
    const { error } = await supabaseAdmin.from("teacher_questions").insert(rows);
    if (error) throw new Error("تعذّر حفظ الأسئلة.");
    return { added: rows.length };
  });

/** Imports ZIP questions by adding new rows or enriching matching saved rows with images and the verified answer. */
export const teacherImportZipQuestions = createServerFn({ method: "POST" })
  .validator((d) =>
    z
      .object({
        token: z.string().min(10).max(200),
        unit: Unit,
        level: Level,
        questions: z.array(Question).min(1).max(5),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const lessons = UNIT_LESSONS[data.unit];
    if (!lessons?.length) throw new Error("الوحدة غير متاحة.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existingRows, error: readError } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, lesson, text, options, answer, diagrams")
      .eq("unit", data.unit)
      .eq("level", data.level);
    if (readError) throw new Error("تعذّر فحص الأسئلة المحفوظة قبل الاستيراد.");

    const existingByKey = new Map<
      string,
      {
        id: number;
        lesson: string;
        text: string;
        options: string[];
        answer: number;
        diagrams: unknown;
      }
    >();
    for (const row of existingRows ?? []) {
      const question = {
        id: Number(row.id),
        lesson: row.lesson,
        text: row.text,
        options: Array.isArray(row.options) ? (row.options as string[]) : [],
        answer: Number(row.answer),
        diagrams: row.diagrams,
      };
      const key = questionDuplicateKey(question);
      const previous = existingByKey.get(key);
      const imageCount = Array.isArray(question.diagrams) ? question.diagrams.length : 0;
      const previousImageCount =
        previous && Array.isArray(previous.diagrams) ? previous.diagrams.length : 0;
      if (!previous || imageCount > previousImageCount) existingByKey.set(key, question);
    }

    let added = 0;
    let updated = 0;
    let unchanged = 0;
    for (const question of data.questions) {
      const lesson = lessons.includes(question.lesson) ? question.lesson : lessons[0]!;
      const key = questionDuplicateKey(question);
      const existing = existingByKey.get(key);
      const diagrams = question.diagrams;
      if (existing) {
        const sameAnswer = existing.answer === question.answer;
        const sameLesson = existing.lesson === lesson;
        const sameDiagrams = JSON.stringify(existing.diagrams ?? []) === JSON.stringify(diagrams);
        if (sameAnswer && sameLesson && sameDiagrams) {
          unchanged += 1;
          continue;
        }

        const { data: updatedRow, error: updateError } = await supabaseAdmin
          .from("teacher_questions")
          .update({
            lesson,
            text: question.text,
            options: question.options,
            answer: question.answer,
            diagrams,
          })
          .eq("id", existing.id)
          .select("id")
          .maybeSingle();
        if (updateError || !updatedRow) {
          throw new Error("تعذّر تحديث سؤال محفوظ بصورته وإجابته.");
        }
        existingByKey.set(key, { ...existing, lesson, answer: question.answer, diagrams });
        updated += 1;
        continue;
      }

      const { data: insertedRow, error: insertError } = await supabaseAdmin
        .from("teacher_questions")
        .insert({
          unit: data.unit,
          level: data.level,
          lesson,
          text: question.text,
          options: question.options,
          answer: question.answer,
          diagrams,
        })
        .select("id")
        .single();
      if (insertError || !insertedRow) {
        throw new Error("تعذّر إضافة أحد أسئلة ZIP.");
      }
      existingByKey.set(key, {
        id: Number(insertedRow.id),
        lesson,
        text: question.text,
        options: question.options,
        answer: question.answer,
        diagrams,
      });
      added += 1;
    }

    return { added, updated, unchanged };
  });

export const teacherListQuestions = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("teacher_questions")
      .select("id, unit, level, lesson, text, options, answer, diagrams")
      .order("id", { ascending: false });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const teacherDeleteQuestion = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200), id: z.number().int() }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.from("teacher_questions").delete().eq("id", data.id);
    return { ok: true };
  });
