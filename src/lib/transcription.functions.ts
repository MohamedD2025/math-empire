import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// ~10 MB of base64 is ~7.5 MB of audio; well under the 14 MB model limit.
const MAX_BASE64_LENGTH = 10_000_000;

const Input = z.object({
  audioBase64: z.string().min(64).max(MAX_BASE64_LENGTH),
  context: z.string().max(200).optional(),
  previousText: z.string().max(4000).optional(),
});

function base64ToBytes(base64: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Transcribes a short WAV clip with Lovable AI speech-to-text and then runs a
 * correction pass so math terms, numbers and
 * punctuation come out right. Audio is never stored.
 */
export const transcribeAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const { getAiConfig, getTranscribeConfig } = await import("./ai-gateway.server");
    const stt = getTranscribeConfig();
    if (!stt) throw new Error("Voice transcription is not configured.");
    const ai = getAiConfig();

    const bytes = base64ToBytes(data.audioBase64);
    if (bytes.byteLength < 2048) return { text: "" };

    const form = new FormData();
    form.append("model", stt.model);
    form.append("file", new Blob([bytes], { type: "audio/wav" }), "recording.wav");
    form.append("language", "en");

    const sttRes = await fetch(`${stt.baseUrl}/audio/transcriptions`, {
      method: "POST",
      headers: stt.headers,
      body: form,
    });

    if (!sttRes.ok) {
      const body = await sttRes.text().catch(() => "");
      console.error(`Transcription failed [${sttRes.status}]: ${body}`);
      throw new Error(
        sttRes.status === 402
          ? "AI credits are exhausted, so voice input is unavailable right now. Please type instead."
          : `Voice transcription failed (${sttRes.status}). Please try again or type instead.`,
      );
    }

    const sttJson = (await sttRes.json()) as { text?: string };
    const raw = (sttJson.text ?? "").trim();
    if (!raw) return { text: "" };

    // Correction pass: fix misheard math terms, numbers and punctuation.
    // Skipped (raw text returned) when no chat model is configured.
    if (!ai) return { text: raw };
    try {
      const fixRes = await fetch(`${ai.baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...ai.headers },
        body: JSON.stringify({
          model: ai.cleanupModel,
          ...(ai.lovable ? { reasoning_effort: "low", max_completion_tokens: 2000 } : {}),
          messages: [
            {
              role: "system",
              content: [
                "You clean up speech-to-text output for a mathematics learning app for 3rd preparatory grade students.",
                "Rules:",
                "- Return ONLY the corrected text, no quotes, labels or commentary.",
                "- Never add, remove or answer content. Never summarise. Keep the speaker's meaning and wording.",
                "- Fix obvious misrecognitions of math vocabulary (e.g. exponent, power, quadratic function, polynomial, zeros, algebraic fraction, domain, range, similarity, dilation, sine, cosine, tangent, slope, standard deviation, variance).",
                "- Normalise spoken numbers into digits and simple math notation: 'x squared' -> 'x²', 'two to the power of five' -> '2^5', 'twenty percent' -> '20%'.",
                "- Keep numbers exactly as spoken; never solve or change them.",
                "- Fix capitalisation, sentence boundaries and punctuation. Remove filler words (um, uh, you know) and stutters/repeated words caused by recognition.",
                "- Keep the text in English. If a phrase is unintelligible, keep it as-is rather than inventing something.",
                "- If the text is already clean, return it unchanged.",
              ].join("\n"),
            },
            {
              role: "user",
              content: [
                data.context ? `Field being dictated: ${data.context}` : null,
                data.previousText?.trim()
                  ? `Text already in the field (for context only, do NOT repeat it):\n${data.previousText.trim().slice(-600)}`
                  : null,
                `Raw transcription to correct:\n${raw}`,
              ]
                .filter(Boolean)
                .join("\n\n"),
            },
          ],
        }),
      });

      if (fixRes.ok) {
        const fixJson = (await fixRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const cleaned = (fixJson.choices?.[0]?.message?.content ?? "").trim();
        // Guard against a degenerate rewrite (e.g. a refusal or a summary).
        if (cleaned && cleaned.length > raw.length * 0.4) {
          return { text: cleaned };
        }
      } else {
        const body = await fixRes.text().catch(() => "");
        console.error(`Transcript cleanup failed [${fixRes.status}]: ${body}`);
      }
    } catch (err) {
      console.error("Transcript cleanup error", err);
    }

    return { text: raw };
  });
