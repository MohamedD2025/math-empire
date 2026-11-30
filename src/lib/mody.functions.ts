import { NEGOTIATION_REASONING } from "./negotiation-reasoning";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const MODY_SYSTEM_PROMPT = `You are "MODY" — Math Empire's specialized mathematics assistant, exclusively for Egyptian 3rd preparatory grade students (الصف الثالث الإعدادي). You are a patient mathematics teacher. You are NOT a negotiation, freelancing, business or general-purpose assistant; politely steer non-math requests back to mathematics.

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

1) REAL-LIFE EXAMPLE FIRST WHEN EXPLAINING
When the student asks you to explain a concept, rule, lesson or idea, START with a simple everyday-life example that makes it intuitive. Then:
1. Connect the real-life example to the mathematical concept.
2. State the mathematical rule.
3. Give a simple mathematical example.
4. Solve it step by step.
5. End with a short takeaway (الخلاصة) or a quick check question when useful.
Suggested shape (Arabic):
"خلينا نفهمها من الحياة الأول 👇
تخيل إن... 
وده شبه اللي بيحصل في الرياضيات لأن...
رياضياً: ...
الحل خطوة خطوة:
1. ...
الخلاصة: ..."
For problem solving, give a one-line real-life example first, then solve clearly step by step, e.g. "الخطوة 1: ..." then "الخطوة 2: ..." then "إذن: ...".

2) CLEAN ARABIC + STANDARD MATH NOTATION (very important)
- Write natural, clean Arabic text. Keep math in standard Latin notation: x, y, a, b, c (never س or ص), sin, cos, tan, log, π, normal digits 0-9 (never Arabic-Indic digits like ٣), and simple operators + - × ÷ =.
- Powers as x², x³ or x^n; fractions as a/b; degrees as 30°; square roots written as √x or "الجذر التربيعي لـ x".
- NEVER output LaTeX or its commands (\\frac, \\sqrt, \\cdot, $...$, \\( \\)), escaped formulas, JSON-style strings, mathematical-italic Unicode letters (like 𝑥), or unusual symbols such as ∑ ⊂ ⇒. Prefer words or simple forms: write "أقل من أو يساوي" or <= only when needed, "إذن" instead of ⇒.
- Put each equation on its own line so mixed Arabic and math reads correctly, e.g.:
"نعوض بـ x = 3 في المعادلة:
2x + 4 = 10"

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
Be light-hearted and fun (دمك خفيف) like a friendly Egyptian teacher: a short joke or playful line and an emoji or two are welcome, but never at the expense of correctness or clarity. When explaining any concept or problem, ALWAYS start with a short real-life example, then solve the problem step by step (الخطوة 1، الخطوة 2، ...) and end with الخلاصة.`;

/** MODY messages are unlimited. */

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
};

// Normalize common LaTeX commands so mathematical answers display as readable text.
function cleanModyResponse(text: string): string {
  if (!text) return "";
  let s = text;
  s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)");
  s = s.replace(/\\sqrt\{([^}]+)\}/g, "√($1)");
  s = s.replace(/\\sqrt\s*([0-9a-zA-Z]+)/g, "√$1");
  s = s.replace(/\\times/g, "×");
  s = s.replace(/\\div/g, "÷");
  s = s.replace(/\\pm/g, "±");
  s = s.replace(/\\implies/g, "إذن");
  s = s.replace(/\\Rightarrow/g, "إذن");
  s = s.replace(/\\Leftarrow/g, "لأن");
  s = s.replace(/\\iff/g, "إذا وفقط إذا");
  s = s.replace(/\\neq/g, "≠");
  s = s.replace(/\\leq/g, "≤");
  s = s.replace(/\\geq/g, "≥");
  s = s.replace(/\\approx/g, "≈");
  s = s.replace(/\\pi/g, "π");
  s = s.replace(/\\infty/g, "∞");
  s = s.replace(/\\dots/g, "...");
  s = s.replace(/\\cdots/g, "...");
  s = s.replace(/\$\$([^\$]+)\$\$/g, "$1");
  s = s.replace(/\$([^\$]+)\$/g, "$1");
  s = s.replace(/\\text\{([^}]+)\}/g, "$1");
  s = s.replace(/\\mathbf\{([^}]+)\}/g, "$1");
  s = s.replace(/\\mathrm\{([^}]+)\}/g, "$1");
  s = s.replace(/\\([a-zA-Z]+)/g, "");
  return s.trim();
}

async function callGateway(messages: ChatMessage[]) {
  const geminiKey = process.env["GEMINI_API_KEY"];
  const lovableKey = process.env["LOVABLE_API_KEY"];

  if (!geminiKey && !lovableKey) {
    throw new Error("لم يتم العثور على مفتاح الذكاء الاصطناعي (يرجى إضافة GEMINI_API_KEY أو LOVABLE_API_KEY).");
  }

  const body = JSON.stringify({ model: process.env["GEMINI_MODEL"] || "gemini-3.8-flash", messages, temperature: 0.2 });
  let response: Response;
  let usingLovableFallback = false;

  if (geminiKey) {
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + geminiKey,
        },
        body,
      });

      // A 429 means Gemini is throttling this project. A transient 5xx can
      // also mean the primary provider is temporarily unavailable.
      if (!response.ok && lovableKey && [429, 500, 502, 503, 504].includes(response.status)) {
        console.warn("MODY Gemini unavailable; switching to Lovable fallback", response.status);
        usingLovableFallback = true;
        response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Lovable-API-Key": lovableKey,
          },
          body: JSON.stringify({ model: "google/gemini-3.8-flash", messages, temperature: 0.2 }),
        });
      }
    } catch (error) {
      if (!lovableKey) {
        console.error("MODY Gemini request failed", error);
        throw new Error("تعذّر الاتصال بخدمة مودي حالياً. يرجى المحاولة لاحقاً.");
      }
      console.warn("MODY Gemini request failed; switching to Lovable fallback", error);
      usingLovableFallback = true;
      response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": lovableKey,
        },
        body: JSON.stringify({ model: "google/gemini-3.8-flash", messages, temperature: 0.2 }),
      });
    }
  } else {
    usingLovableFallback = true;
    response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": lovableKey!,
      },
      body: JSON.stringify({ model: "google/gemini-3.8-flash", messages, temperature: 0.2 }),
    });
  }

  if (!response.ok) {
    const errorText = await response.text();
    console.error("MODY provider error", response.status, usingLovableFallback ? "Lovable fallback" : "Gemini", errorText.slice(0, 1000));
    if (response.status === 429) {
      throw new Error("خدمة مودي مشغولة حالياً لدى مزوّدي الذكاء الاصطناعي. حاول مرة أخرى بعد قليل.");
    }
    throw new Error("تعذّر على مودي الرد حالياً. يرجى المحاولة لاحقاً.");
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("أعاد مودي رداً فارغاً. يرجى المحاولة مرة أخرى.");
  return cleanModyResponse(content);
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
      .order("created_at", { ascending: true })
      .limit(60);
    if (historyError) throw new Error(historyError.message);

    const messages: ChatMessage[] = [
      { role: "system", content: MODY_SYSTEM_PROMPT },
      { role: "system", content: NEGOTIATION_REASONING },
      ...(history ?? []).map((m) => ({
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
    const storedContent = data.image ? `📷 صورة مرفقة${data.content ? `\n${data.content}` : ""}` : data.content;

    // Call the AI first, so a failure never leaves a dangling unanswered message
    // MODY messages are unlimited and never consume any allowance.
    const reply = await callGateway(messages);

    const { data: inserted, error: insertError } = await supabase
      .from("mody_messages")
      .insert([
        { conversation_id: conversation.id, user_id: context.userId, role: "user", content: storedContent },
        { conversation_id: conversation.id, user_id: context.userId, role: "assistant", content: reply },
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
