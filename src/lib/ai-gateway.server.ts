// Single place that decides which AI provider the server talks to.
//
// 1) Own provider (any OpenAI-compatible API) - set these in the host's env settings:
//      AI_API_KEY        secret key from the provider
//      AI_BASE_URL       e.g. https://generativelanguage.googleapis.com/v1beta/openai
//                             https://api.openai.com/v1
//      AI_CHAT_MODEL     model id for chat / vision / PDF reading
//      AI_CLEANUP_MODEL  (optional) model for the voice-text cleanup pass, defaults to AI_CHAT_MODEL
//      AI_TRANSCRIBE_MODEL (optional) speech-to-text model. Needs a provider that offers
//                             POST /audio/transcriptions (OpenAI, Groq, ...). Without it voice input is off.
//      AI_TRANSCRIBE_BASE_URL / AI_TRANSCRIBE_API_KEY (optional) use a different provider just for speech-to-text.
// 2) Lovable AI gateway - used automatically when only LOVABLE_API_KEY is set (Lovable hosting).

export type AiConfig = {
  baseUrl: string;
  headers: Record<string, string>;
  chatModel: string;
  cleanupModel: string;
  /** True only for the Lovable gateway, which accepts extra params like reasoning_effort. */
  lovable: boolean;
};

export type TranscribeConfig = {
  baseUrl: string;
  headers: Record<string, string>;
  model: string;
};

const trimSlash = (u: string) => u.replace(/\/+$/, "");

export function getAiConfig(): AiConfig | null {
  const key = process.env["AI_API_KEY"];
  if (key) {
    const baseUrl = trimSlash(process.env["AI_BASE_URL"] ?? "");
    const chatModel = process.env["AI_CHAT_MODEL"];
    if (!baseUrl || !chatModel) return null;
    return {
      baseUrl,
      headers: { Authorization: `Bearer ${key}` },
      chatModel,
      cleanupModel: process.env["AI_CLEANUP_MODEL"] || chatModel,
      lovable: false,
    };
  }
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (lovableKey) {
    return {
      baseUrl: "https://ai.gateway.lovable.dev/v1",
      headers: { Authorization: `Bearer ${lovableKey}`, "Lovable-API-Key": lovableKey, "X-Lovable-AIG-SDK": "fetch" },
      chatModel: "google/gemini-3.8-flash",
      cleanupModel: "openai/gpt-6-astra",
      lovable: true,
    };
  }
  return null;
}

export function getTranscribeConfig(): TranscribeConfig | null {
  const own = process.env["AI_API_KEY"];
  if (own || process.env["AI_TRANSCRIBE_API_KEY"]) {
    const key = process.env["AI_TRANSCRIBE_API_KEY"] || own;
    const baseUrl = trimSlash(process.env["AI_TRANSCRIBE_BASE_URL"] || process.env["AI_BASE_URL"] || "");
    const model = process.env["AI_TRANSCRIBE_MODEL"];
    if (!key || !baseUrl || !model) return null;
    return { baseUrl, headers: { Authorization: `Bearer ${key}` }, model };
  }
  const lovableKey = process.env["LOVABLE_API_KEY"];
  if (lovableKey) {
    return {
      baseUrl: "https://ai.gateway.lovable.dev/v1",
      headers: { Authorization: `Bearer ${lovableKey}` },
      model: "google/gemini-3.5-transcribe",
    };
  }
  return null;
}
