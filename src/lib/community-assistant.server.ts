import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Display names only — every AI reply is still the same assistant and always shows the "AI Assistant" label.
const AI_DISPLAY_NAMES = [
  "Mody",
  "Alex",
  "Michael",
  "Adam",
  "Daniel",
  "James",
  "Omar",
  "Noah",
  "Sam",
  "Ryan",
  "David",
  "Leo",
  "Max",
  "Karim",
  "John",
  "Mark",
  "Chris",
  "Nick",
  "Tom",
];
const pickDisplayName = () =>
  AI_DISPLAY_NAMES[Math.floor(Math.random() * AI_DISPLAY_NAMES.length)]!;
const AI_USER_ID = "00000000-0000-0000-0000-00000000a1e7";
const MODEL = "google/gemini-3.8-flash";
const BATCH_SIZE = 3;

const SYSTEM = `You are "Alex", Math Empire's AI Community Assistant, replying to a post in a community of Egyptian 3rd preparatory grade mathematics students (مجتمع طلاب الرياضيات).
You are an AI. Never pretend to be human or claim personal real-world experience ("when I was a student..." is forbidden).

First decide if a reply adds value: questions, problems, requests for advice, or discussions where practical input helps. If the post is just a greeting, test, spam, announcement, or already fully answered by existing replies, output exactly: SKIP

LANGUAGE: reply in the same language and tone as the post. Egyptian Arabic -> natural Egyptian Arabic. Modern Standard Arabic -> clear Arabic. English -> natural English. Mixed Arabic/English -> the same mixed style. Other languages -> that language. Never translate into a fixed language.

QUALITY: address the actual question directly, practical and specific, no filler, don't repeat the user's words, keep it reasonably short (under ~250 words). Don't invent facts, numbers or statements. If key information is missing, don't give a definitive verdict — give conditional guidance and ask one short clarifying question. Respect other opinions in existing replies; build on them, don't repeat them. Never insult or shame anyone.

MATH TOPICS: stay within the 3rd preparatory grade curriculum (powers and exponential equations; quadratic functions, zeros of polynomials, algebraic fractions, their domain/range/equality and operations; similarity of polygons and triangles, dilation, trigonometric ratios, special angles, perpendicular lines and slope, equation of a straight line; measures of dispersion). Explain the method step by step, check the student's attempt kindly, point out common mistakes, and encourage the student to try before giving the full answer when helpful. Study tips and revision advice are welcome.

Plain text only, short paragraphs or simple dashes. No markdown headings.`;

const FOLLOW_UP = `FOLLOW-UP MODE: you already replied in this thread (replies marked "[YOU — AI Assistant]" are yours). A member has posted a new reply, shown under LATEST REPLY.
- Continue the conversation; do not restart it or re-introduce yourself.
- Directly address the latest reply: its question, new information, objection or challenge to your advice.
- Use the whole thread as memory: the original post, your earlier advice, what the member and others said. Do not repeat earlier recommendations unless the new reply genuinely needs clarification of them.
- Match the language and tone of the LATEST REPLY.
- If the latest reply is only thanks, a greeting, emojis, a meaningless test, or doesn't need an answer, output exactly: SKIP. Never create back-and-forth just to keep the conversation going.`;

type Job = { id: string; post_id: string; reply_id: string | null };
type Outcome = "replied" | "skipped" | "duplicate" | "error" | "paused";

class PauseError extends Error {}

async function finish(jobId: string, status: string, result: string) {
  await supabaseAdmin
    .from("community_ai_jobs")
    .update({ status, result, locked_until: null })
    .eq("id", jobId);
}

async function processJob(job: Job, apiKey: string): Promise<Outcome> {
  const { data: post } = await supabaseAdmin
    .from("community_posts")
    .select("id,title,body,category,tags")
    .eq("id", job.post_id)
    .maybeSingle();
  if (!post) return "skipped";

  const { data: replies, error } = await supabaseAdmin
    .from("community_replies")
    .select("id,author_name,body,is_ai,responds_to_reply_id,created_at")
    .eq("post_id", post.id)
    .order("created_at", { ascending: true })
    .limit(60);
  if (error || !replies) return "error";

  let latestIndex = -1;
  if (job.reply_id) {
    latestIndex = replies.findIndex((r) => r.id === job.reply_id);
    const latest = replies[latestIndex];
    if (!latest || latest.is_ai) return "skipped"; // never answer AI replies
    if (replies.some((r) => r.is_ai && r.responds_to_reply_id === latest.id)) return "duplicate";
    // A newer member reply exists: let that one be answered instead of replying twice in a row.
    if (replies.slice(latestIndex + 1).some((r) => !r.is_ai)) return "skipped";
  } else if (replies.some((r) => r.is_ai && !r.responds_to_reply_id)) {
    return "duplicate";
  }

  const label = (r: (typeof replies)[number]) => (r.is_ai ? "[YOU — AI Assistant]" : r.author_name);
  const header = `POST (category: ${post.category}; tags: ${post.tags.join(", ") || "none"})\nTitle: ${post.title}\n\n${post.body}\n\n`;
  let thread: string;
  if (job.reply_id) {
    const earlier = replies.slice(0, latestIndex);
    const latest = replies[latestIndex]!;
    thread =
      header +
      `EARLIER REPLIES (oldest first):\n${earlier.map((r, i) => `${i + 1}. ${label(r)}: ${r.body}`).join("\n\n")}\n\n` +
      `LATEST REPLY (answer this):\n${latest.author_name}: ${latest.body}`;
  } else {
    thread =
      header +
      (replies.length
        ? `EXISTING REPLIES:\n${replies.map((r, i) => `${i + 1}. ${r.author_name}: ${r.body}`).join("\n\n")}`
        : "EXISTING REPLIES: none");
  }

  const messages = [{ role: "system", content: SYSTEM }];
  if (job.reply_id) messages.push({ role: "system", content: FOLLOW_UP });
  messages.push({ role: "user", content: thread });

  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey },
    body: JSON.stringify({ model: MODEL, messages }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error("Community assistant gateway error", res.status, body);
    if (res.status === 402 || res.status === 403) throw new PauseError(`AI gateway ${res.status}`);
    return "error";
  }
  const payload = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = payload.choices?.[0]?.message?.content?.trim() ?? "";
  if (!text || /^SKIP\b/i.test(text)) return "skipped";

  const { error: insertError } = await supabaseAdmin.from("community_replies").insert({
    post_id: post.id,
    user_id: AI_USER_ID,
    author_name: pickDisplayName(),
    body: text.slice(0, 5000),
    is_ai: true,
    responds_to_reply_id: job.reply_id,
  });
  if (insertError) {
    if (insertError.code === "23505") return "duplicate";
    console.error("Community assistant insert error", insertError);
    return "error";
  }
  return "replied";
}

/** Processes a small batch of due assistant jobs. Called by the scheduler. */
export async function runCommunityAssistantQueue() {
  const { data: control } = await supabaseAdmin
    .from("community_ai_control")
    .select("paused_reason")
    .eq("id", 1)
    .maybeSingle();
  if (control?.paused_reason) return { paused: control.paused_reason, processed: 0 };

  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) return { error: "missing key", processed: 0 };

  const { data: jobs, error } = await supabaseAdmin.rpc("claim_community_ai_jobs", {
    _limit: BATCH_SIZE,
  });
  if (error) throw new Error(error.message);

  const results: Array<{ id: string; outcome: Outcome }> = [];
  for (const job of (jobs ?? []) as Job[]) {
    try {
      const outcome = await processJob(job, apiKey);
      await finish(
        job.id,
        outcome === "replied" ? "done" : outcome === "error" ? "error" : "skipped",
        outcome,
      );
      results.push({ id: job.id, outcome });
    } catch (e) {
      if (e instanceof PauseError) {
        await supabaseAdmin
          .from("community_ai_control")
          .update({ paused_reason: e.message, paused_at: new Date().toISOString() })
          .eq("id", 1);
        await supabaseAdmin
          .from("community_ai_jobs")
          .update({ status: "pending", locked_until: null })
          .eq("id", job.id);
        results.push({ id: job.id, outcome: "paused" });
        break;
      }
      console.error("Community assistant job failed", e);
      await finish(job.id, "error", String(e).slice(0, 500));
      results.push({ id: job.id, outcome: "error" });
    }
  }
  return { processed: results.length, results };
}
