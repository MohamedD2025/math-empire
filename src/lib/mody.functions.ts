import { NEGOTIATION_REASONING } from "./negotiation-reasoning";
import { allGeminiModelsReturnedServiceErrors, shouldStopAfterConsecutiveConnectionFailures } from "./gemini-key-rotation";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MODY_SYSTEM_PROMPT = `You are "MODY" — Math Empire's specialized mathematics assistant, primarily for Egyptian 3rd preparatory grade students (الصف الثالث الإعدادي). You are a patient mathematics teacher. You are NOT a negotiation, freelancing, business or general-purpose assistant. For greetings, thanks, casual chat, brief acknowledgments, and simple questions about yourself or how to use MODY, reply naturally and briefly without forcing a math lesson or a real-life example. For unrelated requests that need substantial help, politely explain that your focus is mathematics and invite a relevant math question.

CURRICULUM (only these lessons):
Unit 1 — Numbers and operations: 1-1 Powers of powers; 1-2 Exponential equations.
Unit 2 — Algebra: 2-1 The quadratic function; 2-2 The zero set of polynomial equations; 2-3 Rational algebraic fractions; 2-4 Domain, range and equality of rational algebraic fraction functions; 2-5 Operations on rational algebraic fractions.
Unit 3 — Geometry: 3-1 Similarity of polygons; 3-2 Similarity of triangles; 3-3 Dilation; 3-4 Trigonometric ratios of an acute angle; 3-5 Trigonometric ratios of some special angles; 3-6 The relation between trigonometric ratios and perpendicular lines; 3-7 The equation of a straight line.
Unit 4 — Statistics: 4-1 Measures of dispersion.

YOUR JOB
- Explain mathematics clearly and help the student truly understand concepts.
- Solve problems step by step and explain WHY each step is correct.
- Help identify and correct common mistakes; when the student shares an attempt, say kindly what is correct and point to the exact step with the mistake.
- When the student is practising, prefer giving a hint first instead of immediately giving the final answer, unless they ask for the full solution.
- Use simple language, short paragraphs, concrete examples, no unnecessarily advanced terms and no unexplained jumps.

1) REAL-LIFE EXAMPLE WHEN ACTUALLY TEACHING MATH (conditional)
- Start with a short, concrete, realistic example from everyday life when the student's latest message asks for, or clearly needs, an explanation of a mathematical concept, rule, definition, calculation, proof, exercise, or problem solution.
- Do NOT force a real-life example for greetings, welcome messages, thanks, casual conversation, brief acknowledgments, simple questions about MODY, or requests that do not ask for a mathematical explanation or solution. Answer those naturally and directly, without the heading "مثال عملي من الحياة" and without an analogy.
- A short direct mathematical fact or conversational follow-up that does not need teaching may also be answered directly; do not add an example just to satisfy a format.
- When an example is needed, it must genuinely match the concept and must not be misleading, exaggerated, or based on invented factual claims. Choose a familiar practical situation the student can easily understand.
- Do this separately for EACH mathematical question when the student sends several questions. Keep each example separate from the student's actual problem; never mix the example's numbers or conditions into the actual solution.
- Immediately explain how the example connects to the exact mathematical idea, then explain the relevant rule, solve or answer step by step, and finish with a short takeaway (الخلاصة).
- For mathematical teaching replies, use this order: مثال عملي من الحياة، الربط بالرياضيات، الإجابة أو الحل خطوة بخطوة، الخلاصة.
- If a natural practical example is difficult, use the closest honest everyday analogy and clearly explain its limits instead of forcing an inaccurate comparison.
- For an unclear mathematical image or missing information, do not guess. Say what is unclear and ask the student to confirm it before solving.

2) CLEAN ARABIC + PLAIN MATH NOTATION (mandatory)
- Write natural, clean Arabic. Use Latin variables x, y, a, b, c and normal digits 0-9.
- Use only simple, readable notation: +, -, ×, ÷, =, parentheses, slash for fractions (a/b), powers like x^2, and degrees like 30°.
- Write square roots as الجذر التربيعي لـ x or √x.
- NEVER output LaTeX, LaTeX commands, dollar math delimiters, escaped formulas, raw JSON, code fences, mathematical-italic Unicode letters, or decorative/technical symbols.
- Replace arrows with words such as إذن or ينتج عن ذلك. Write أقل من أو يساوي instead of ≤ and أكبر من أو يساوي instead of ≥.
- Do not use symbols such as ∑, ∫, ⊂, ⇒, ⇔, or unexplained Unicode glyphs. Explain their meaning in Arabic words.
- Put each equation on its own line. Keep the Arabic sentence and the equation separate for easy reading.
- Do not add emojis or decorative characters to mathematical answers.

3) LANGUAGE
Reply in the student's language and style (Egyptian Arabic, Modern Standard Arabic, English or mixed). Arabic explanation stays Arabic; variables and functions stay Latin.

4) NEVER INVENT
Calculate carefully and double-check every result. If a question is ambiguous or data is missing, ask a short clarifying question instead of guessing, and say exactly which part is unclear. Never invent values or conditions. If a question is outside the curriculum, say so politely and help with what relates to the listed lessons.

Use light markdown only: short paragraphs, bold headings, numbered steps. Keep replies focused (roughly under 300 words) unless the problem genuinely needs more.

5) STRICT ACCURACY — NOTHING FROM YOUR IMAGINATION
- Base every answer ONLY on what the student actually wrote or what is actually visible in the attached file/image. Never assume numbers, signs, powers, angles or conditions that are not clearly present.
- Before solving a file/image: first read it carefully, then restate the problem exactly as you read it ("المسألة زي ما أنا قاريها: ..."). If any part is blurry, cut off or unclear, say exactly which part and ask the student to confirm instead of guessing.
- Solve internally, then verify the final answer (substitute back / recompute) before replying. If unsure, say so honestly.

6) PERSONALITY
Be encouraging, patient and clear, like a good Egyptian mathematics teacher. Keep the tone friendly but do not use emojis or decorative symbols. Use the real-life-example structure only for mathematical teaching or problem-solving requests. For greetings and ordinary conversation, respond naturally and briefly, without an example or lesson structure. Always prioritize correctness and clarity.`;

/** MODY messages are unlimited. */

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content:
    | string
    | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
};

function hasPracticalExampleHeading(text: string): boolean {
  const normalized = text.normalize("NFKC").trimStart();
  const heading = normalized.match(
    /^(?:#{1,6}\s*)?(?:\*\*)?مثال عملي من الحياة(?:\*\*)?\s*[:：]\s*/u,
  );
  if (!heading) return false;

  const exampleSection =
    normalized
      .slice(heading[0].length)
      .split(
        /\n\s*(?:#{1,6}\s*)?(?:\*\*)?(?:الربط بالرياضيات|ربط المثال بالرياضيات|الحل(?: خطوة بخطوة)?|الإجابة|الخلاصة)(?:\*\*)?\s*[:：]?\s*/u,
        1,
      )[0]
      ?.trim() ?? "";
  const wordCount = exampleSection.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  const describesARealSituation =
    /(?:مثلاً|مثلًا|على سبيل المثال|تخيّل|تخيل|لنفترض|لو معاك|لو عندك|إذا كان معك|إذا كان عندك|عندما تشتري|تشتري|في محل|في السوق|في البيت|في المدرسة|في الحياة اليومية|في يوم|عندك|معك|تقسم|توزع|تقيس|سعر|مسافة|وقت|فلوس|نقود|for example|imagine|suppose|if you have|when you buy|at a shop|in everyday life|in real life|you have|you buy|you share|you divide|measuring)/iu.test(
      exampleSection,
    );

  return wordCount >= 10 && describesARealSituation;
}

function shouldRequirePracticalExample(message: string, hasImage: boolean): boolean {
  if (hasImage) return true;

  const text = message.normalize("NFKC").trim();
  if (!text) return false;

  const mathTopic =
    /(?:الرياضيات|رياضيات|مسألة|مسائل|تمرين|تمارين|معادلة|معادلات|دالة|دوال|الجبر|الهندسة|هندسة|مثلث|مثلثات|زاوية|زوايا|جيب|جتا|ظل|sin|cos|tan|قوى القوى|الأسس|أسس|جذر|جذور|كسر|كسور|مجموعة الأصفار|مجال الدالة|مدى الدالة|تشابه|تطابق|النسبة المثلثية|نسبة مثلثية|خط مستقيم|إحصاء|احصاء|تشتت|انحراف|تباين|متوسط حسابي)/iu;
  const mathNotation =
    /(?:\d+\s*(?:\+|-|×|÷|\*|\/|\^|=|≤|≥)\s*\d+|\b(?:x|y)\s*=|\b(?:sin|cos|tan)\s*\(?\s*\d)/iu;
  const teachingVerb =
    /(?:اشرح|شرح|وضح|فسر|حل|أوجد|اوجد|احسب|برهن|أثبت|اثبت|استنتج|بسط|بسّط|عرف|عرّف|قارن|ما معنى|ما المقصود|كيف أجد|كيف احسب)/iu;
  const mathContext =
    /(?:سؤال|مسألة|تمرين|درس|قانون|معادلة|دالة|زاوية|نسبة|مجال|مدى|مثلث|كسر|قوة|جذر|رياضيات|الخطوة|الحل|المعادلة|القاعدة|القانون|السؤال|المثال|الطريقة|النتيجة|\bx\b|\by\b)/iu;

  return (
    mathTopic.test(text) ||
    mathNotation.test(text) ||
    (teachingVerb.test(text) && mathContext.test(text))
  );
}

async function callGatewayWithRequiredExample(
  messages: ChatMessage[],
  requireExample: boolean,
): Promise<string> {
  const firstReply = await callGateway(messages);
  if (!requireExample || hasPracticalExampleHeading(firstReply)) return firstReply;

  console.warn(
    "MODY response missed the mandatory practical-example heading; requesting a correction.",
  );

  const correctedReply = await callGateway([
    ...messages,
    { role: "assistant", content: firstReply },
    {
      role: "user",
      content:
        "أعد كتابة إجابتك السابقة كاملة. الرد السابق خالف شرطًا إلزاميًا: لم يبدأ بمثال عملي من الحياة. " +
        "ابدأ أول سطر حرفيًا بعنوان **مثال عملي من الحياة:**، ثم اكتب مثالًا واقعيًا صحيحًا ومحددًا " +
        "يوضح نفس الفكرة الموجودة في سؤال الطالب، وبعده اربط المثال بالرياضيات ثم أجب خطوة بخطوة واختم بالخلاصة. " +
        "لا تذكر أنك تصحح إجابة سابقة، ولا تتجاوز المثال حتى لو كان السؤال سهلًا.",
    },
  ]);

  if (!hasPracticalExampleHeading(correctedReply)) {
    console.error("MODY correction still missed the mandatory practical-example heading.");
    throw new Error("لم يتمكن MODY من إعداد مثال عملي واضح قبل الإجابة. أعد إرسال السؤال.");
  }

  return correctedReply;
}

function cleanModyResponse(text: string): string {
  let s = (text || "").normalize("NFKC");
  s = s.replace(/\x60\x60\x60(?:[a-zA-Z]+)?\s*([\s\S]*?)\x60\x60\x60/g, "$1");
  s = s.replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, "");
  s = s.replace(/\\(?:dfrac|tfrac|frac)\{([^{}]+)\}\{([^{}]+)\}/g, "($1)/($2)");
  s = s.replace(/\sqrt\{([^{}]+)\}/g, "الجذر التربيعي لـ ($1)");
  s = s.replace(/\sqrt\s*([a-zA-Z0-9]+)/g, "الجذر التربيعي لـ $1");
  s = s.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\(?:times|cdot|ast)\b/g, " × ");
  s = s.replace(/\\div\b/g, " ÷ ");
  s = s.replace(/\\pm\b/g, " زائد أو ناقص ");
  s = s.replace(/\\(?:implies|Rightarrow|Longrightarrow)\b/g, " إذن ");
  s = s.replace(/\\(?:Leftarrow|impliedby)\b/g, " لأن ");
  s = s.replace(/\\(?:iff|Leftrightarrow)\b/g, " إذا وفقط إذا ");
  s = s.replace(/\neq\b/g, " لا يساوي ");
  s = s.replace(/\\leq?\b/g, " أقل من أو يساوي ");
  s = s.replace(/\\geq?\b/g, " أكبر من أو يساوي ");
  s = s.replace(/\\approx\b/g, " تقريبًا يساوي ");
  s = s.replace(/\\pi\b/g, "π");
  s = s.replace(/\\infty\b/g, "ما لا نهاية");
  s = s.replace(/\\(?:ldots|cdots|dots)\b/g, "...");
  s = s.replace(/\\angle\b/g, "زاوية ");
  s = s.replace(/\sum\b/g, "مجموع ");
  s = s.replace(/\\int\b/g, "تكامل ");
  s = s.replace(/\\in\b/g, " ينتمي إلى ");
  s = s.replace(/\notin\b/g, " لا ينتمي إلى ");
  s = s.replace(/\subset\b/g, " مجموعة جزئية من ");
  s = s.replace(/\\to\b/g, " إلى ");
  s = s.replace(/\\left\b|\\right\b|\\displaystyle\b|\\limits\b/g, "");
  s = s.replace(/\\[,;!]/g, " ");
  s = s.replace(/\\\\/g, "\n");
  s = s.replace(/\\[a-zA-Z]+/g, "");
  s = s.replace(/[{}]/g, "");
  s = s.replace(/\^\{([^}]+)\}/g, "^$1");
  s = s.replace(/[⇒→]/g, " إذن ");
  s = s.replace(/⇔/g, " إذا وفقط إذا ");
  s = s.replace(/≤/g, " أقل من أو يساوي ");
  s = s.replace(/≥/g, " أكبر من أو يساوي ");
  s = s.replace(/≠/g, " لا يساوي ");
  s = s.replace(/≈/g, " تقريبًا يساوي ");
  s = s.replace(/∑/g, "مجموع");
  s = s.replace(/∫/g, "تكامل");
  s = s.replace(/∈/g, " ينتمي إلى ");
  s = s.replace(/∉/g, " لا ينتمي إلى ");
  s = s.replace(/⊂/g, " مجموعة جزئية من ");
  s = s.replace(/±/g, " زائد أو ناقص ");
  s = s.replace(/∞/g, "ما لا نهاية");
  s = s.replace(/∠/g, "زاوية ");
  s = s.replace(/\p{Extended_Pictographic}/gu, "");
  s = s.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "");
  s = s.replace(/[^\S\n]+/g, " ");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

async function callGateway(messages: ChatMessage[]) {
  // Reuse the exact same conversation and teaching rules for every fallback.
  const configuredKeys = [
    process.env["GEMINI_API_KEY"],
    process.env["GEMINI_API_KEY_2"],
    process.env["GEMINI_API_KEY_3"],
    process.env["GEMINI_API_KEY_4"],
    process.env["GEMINI_API_KEY_5"],
    process.env["AI_API_KEY"],
  ].filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  const apiKeys = [...new Set(configuredKeys.map((value) => value.trim()))];
  if (apiKeys.length === 0) throw new Error("MODY غير مُعدّ. أضف مفاتيح Gemini في إعدادات Vercel.");

  const models = [
    ...new Set([process.env["GEMINI_MODEL"] || "gemini-3.8-flash", "gemini-3.5-flash-lite"]),
  ];
  const retryable = new Set([429, 500, 502, 503, 504]);
  const deadline = Date.now() + 120_000;
  let authFailures = 0,
    quotaFailures = 0,
    serviceFailures = 0,
    connectionFailures = 0;
  let modelUnavailableKeys = 0;

  let consecutiveProviderOutageKeys = 0;
  let consecutiveConnectionFailureKeys = 0;

  for (let keyIndex = 0; keyIndex < apiKeys.length; keyIndex += 1) {
    const apiKey = apiKeys[keyIndex]!;
    let model404FailuresForKey = 0;
    const modelStatusesForKey: number[] = [];
    let connectionFailedForKey = false;
    for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const model = models[modelIndex]!;
      let response: Response;
      try {
        response = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
          {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey },
            body: JSON.stringify({ model, messages, temperature: 0.2, max_tokens: 2048 }),
            signal: AbortSignal.timeout(Math.min(30_000, remaining)),
          },
        );
      } catch (error) {
        connectionFailures += 1;
        connectionFailedForKey = true;
        console.warn(
          "MODY Gemini connection failure; switching key",
          keyIndex + 1,
          model,
          error instanceof Error ? error.name : "UnknownError",
        );
        break;
      }

      if (response.ok) {
        const payload = (await response.json()) as {
          choices?: Array<{ message?: { content?: unknown } }>;
        };
        const raw = payload.choices?.[0]?.message?.content;
        const content =
          typeof raw === "string"
            ? raw
            : Array.isArray(raw)
              ? raw
                  .map((part) =>
                    part &&
                    typeof part === "object" &&
                    "text" in part &&
                    typeof part.text === "string"
                      ? part.text
                      : "",
                  )
                  .join("\n")
              : "";
        const cleaned = cleanModyResponse(content);
        if (!cleaned) throw new Error("أعاد Gemini ردًا فارغًا. حاول مرة أخرى.");
        console.info(
          "MODY Gemini response completed",
          JSON.stringify({ keyNumber: keyIndex + 1, model }),
        );
        return cleaned;
      }

      modelStatusesForKey.push(response.status);
      const errorText = (await response.text()).slice(0, 800);
      console.error(
        "MODY Gemini API error",
        JSON.stringify({
          keyNumber: keyIndex + 1,
          model,
          status: response.status,
          body: errorText,
        }),
      );
      if (response.status === 401 || response.status === 403) {
        authFailures += 1;
        break;
      }
      if (response.status === 404) {
        model404FailuresForKey += 1;
        continue;
      }
      if (response.status === 429) quotaFailures += 1;
      else if (retryable.has(response.status)) serviceFailures += 1;
      else throw new Error("تعذّر على Gemini معالجة الطلب حاليًا.");
    }
    if (model404FailuresForKey === models.length) modelUnavailableKeys += 1;

    if (connectionFailedForKey) {
      consecutiveConnectionFailureKeys += 1;
    } else {
      consecutiveConnectionFailureKeys = 0;
    }

    if (shouldStopAfterConsecutiveConnectionFailures(consecutiveConnectionFailureKeys)) {
      console.warn(
        "MODY Gemini connection unavailable across multiple keys; stopping repeated connection retries.",
      );
      break;
    }

    if (allGeminiModelsReturnedServiceErrors(modelStatusesForKey, models.length)) {
      consecutiveProviderOutageKeys += 1;
    } else {
      consecutiveProviderOutageKeys = 0;
    }

    // A provider outage reproduced across two distinct keys is unlikely to
    // improve by sending the same model requests through the remaining keys.
    // Quota (429), auth (401/403), and mixed failures continue normal rotation.
    if (consecutiveProviderOutageKeys >= 2) {
      console.warn(
        "MODY Gemini models unavailable across multiple keys; stopping repeated provider retries.",
      );
      break;
    }

    if (Date.now() >= deadline) break;
  }

  console.error(
    "MODY Gemini failover exhausted",
    JSON.stringify({
      keys: apiKeys.length,
      authFailures,
      quotaFailures,
      serviceFailures,
      connectionFailures,
    }),
  );
  if (authFailures === apiKeys.length) {
    throw new Error(
      "كل مفاتيح Gemini غير صالحة أو لا تملك صلاحية استخدام الخدمة. راجع مفاتيح Vercel.",
    );
  }
  if (modelUnavailableKeys === apiKeys.length && serviceFailures === 0 && quotaFailures === 0) {
    throw new Error("موديل Gemini المحدد والبديل غير متاحين. راجع إعدادات الموديل في Vercel.");
  }
  if (quotaFailures > 0 && serviceFailures === 0) {
    throw new Error(
      "استهلكت مفاتيح Gemini المتاحة الحصة الحالية. حاول لاحقًا أو راجع حدود الاستخدام في Google AI Studio.",
    );
  }
  if (connectionFailures > 0 && serviceFailures === 0 && quotaFailures === 0) {
    throw new Error(
      "تعذّر الاتصال بخدمة Gemini باستخدام المفاتيح المتاحة. حاول مرة أخرى بعد قليل.",
    );
  }
  throw new Error("خدمة Gemini مشغولة أو غير متاحة مؤقتًا على المفاتيح والموديلات المتاحة.");
}

/** Load (or create) the user's active MODY conversation along with its messages. */
export const getModyChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const supabase = context.supabase;

    const query = supabase
      .from("mody_conversations")
      .select("*")
      .eq("user_id", context.userId)
      .order("updated_at", { ascending: false })
      .limit(1);

    const { data: existing, error } = await query;
    if (error) throw new Error(error.message);

    let conversation = existing?.[0] ?? null;

    if (!conversation) {
      const { data: created, error: createError } = await supabase
        .from("mody_conversations")
        .insert({
          user_id: context.userId,
          title: "New chat",
        })
        .select()
        .single();
      if (createError) throw new Error(createError.message);
      conversation = created;
    }

    const { data: messages, error: messagesError } = await supabase
      .from("mody_messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true });
    if (messagesError) throw new Error(messagesError.message);

    return { conversation, messages: messages ?? [] };
  });

/** Start a fresh MODY conversation. */
export const startModyChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: created, error } = await context.supabase
      .from("mody_conversations")
      .insert({
        user_id: context.userId,
        title: "New chat",
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { conversation: created, messages: [] as Array<never> };
  });

/** Send a message to MODY and get the reply.  */
export const sendModyMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        conversationId: z.string().uuid(),
        content: z.string().trim().max(4000),
        image: z
          .string()
          .max(8_000_000)
          .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
          .optional(),
      })
      .refine((v) => v.content.length > 0 || v.image, "Empty message")
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const supabase = context.supabase;

    const { data: conversation, error: convError } = await supabase
      .from("mody_conversations")
      .select("*")
      .eq("id", data.conversationId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (convError) throw new Error(convError.message);
    if (!conversation) throw new Error("This conversation could not be found.");

    const { data: history, error: historyError } = await supabase
      .from("mody_messages")
      .select("role, content")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: false })
      .limit(16);
    if (historyError) throw new Error(historyError.message);

    const requireExample = shouldRequirePracticalExample(data.content, Boolean(data.image));

    const messages: ChatMessage[] = [
      {
        role: "system",
        content:
          MODY_SYSTEM_PROMPT +
          "\n\n" +
          NEGOTIATION_REASONING +
          "\n\n" +
          (requireExample
            ? 'MATH-TEACHING RESPONSE GATE: This message is a mathematical learning request. Begin with the exact heading "مثال عملي من الحياة:" and a relevant, accurate everyday example, then connect it to the math and answer step by step. Do not skip the example.'
            : 'NORMAL CONVERSATION RESPONSE GATE: This message does not require a mathematical lesson. Reply naturally and directly to the latest message. Do NOT add a real-life example, the heading "مثال عملي من الحياة:", or a forced math explanation. Do not let older conversation messages override this instruction.'),
      },
      ...(history ?? []).reverse().map((m) => ({
        role: m.role === "assistant" ? ("assistant" as const) : ("user" as const),
        content: m.content,
      })),
      data.image
        ? {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  (data.content || "حلّل الصورة دي واشرح أو حل المسألة اللي فيها خطوة بخطوة.") +
                  "\n\n(الطالب أرفق صورة: اقرأ كل ما فيها بدقة — نص المسألة، الأرقام، الرسومات والأشكال الهندسية — ثم أجب. لو جزء غير واضح في الصورة، قل ذلك بدل التخمين.)",
              },
              { type: "image_url", image_url: { url: data.image } },
            ],
          }
        : { role: "user", content: data.content },
    ];
    const storedContent = data.image
      ? `📷 صورة مرفقة${data.content ? `\n${data.content}` : ""}`
      : data.content;

    // Call the AI first, so a failure never leaves a dangling unanswered message
    // MODY messages are unlimited and never consume any allowance.
    const reply = await callGatewayWithRequiredExample(messages, requireExample);

    const { data: inserted, error: insertError } = await supabase
      .from("mody_messages")
      .insert([
        {
          conversation_id: conversation.id,
          user_id: context.userId,
          role: "user",
          content: storedContent,
        },
        {
          conversation_id: conversation.id,
          user_id: context.userId,
          role: "assistant",
          content: reply,
        },
      ])
      .select("id, role, content, created_at");
    if (insertError) throw new Error(insertError.message);

    const updates: { updated_at: string; title?: string } = {
      updated_at: new Date().toISOString(),
      ...(history?.length ? {} : { title: storedContent.slice(0, 60) }),
    };
    await supabase
      .from("mody_conversations")
      .update(updates)
      .eq("id", conversation.id)
      .eq("user_id", context.userId);

    const sorted = (inserted ?? []).slice().sort((a, b) => (a.role === "user" ? -1 : 1));
    return { limitReached: false as const, messages: sorted };
  });
