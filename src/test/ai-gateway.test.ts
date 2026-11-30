import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { getAiConfig, getTranscribeConfig } from "@/lib/ai-gateway.server";

const KEYS = [
  "AI_API_KEY", "AI_BASE_URL", "AI_CHAT_MODEL", "AI_CLEANUP_MODEL", "AI_TRANSCRIBE_MODEL",
  "AI_TRANSCRIBE_BASE_URL", "AI_TRANSCRIBE_API_KEY", "LOVABLE_API_KEY",
] as const;
const saved: Record<string, string | undefined> = {};

beforeEach(() => {
  for (const k of KEYS) { saved[k] = process.env[k]; delete process.env[k]; }
});
afterEach(() => {
  for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

describe("getAiConfig", () => {
  it("is null when nothing is configured", () => {
    expect(getAiConfig()).toBeNull();
    expect(getTranscribeConfig()).toBeNull();
  });

  it("uses an own provider and trims the trailing slash", () => {
    process.env["AI_API_KEY"] = "k";
    process.env["AI_BASE_URL"] = "https://api.example.com/v1/";
    process.env["AI_CHAT_MODEL"] = "m1";
    const c = getAiConfig()!;
    expect(c.baseUrl).toBe("https://api.example.com/v1");
    expect(c.headers).toEqual({ Authorization: "Bearer k" });
    expect(c.chatModel).toBe("m1");
    expect(c.cleanupModel).toBe("m1");
    expect(c.lovable).toBe(false);
  });

  it("is null for an own key without base URL or model (no silent fallback to a wrong host)", () => {
    process.env["AI_API_KEY"] = "k";
    process.env["LOVABLE_API_KEY"] = "l";
    expect(getAiConfig()).toBeNull();
  });

  it("falls back to the Lovable gateway when only LOVABLE_API_KEY is set", () => {
    process.env["LOVABLE_API_KEY"] = "l";
    const c = getAiConfig()!;
    expect(c.lovable).toBe(true);
    expect(c.baseUrl).toBe("https://ai.gateway.lovable.dev/v1");
    expect(getTranscribeConfig()?.model).toBe("google/gemini-3.5-transcribe");
  });
});

describe("getTranscribeConfig", () => {
  it("needs a speech-to-text model with an own provider", () => {
    process.env["AI_API_KEY"] = "k";
    process.env["AI_BASE_URL"] = "https://api.example.com/v1";
    process.env["AI_CHAT_MODEL"] = "m1";
    expect(getTranscribeConfig()).toBeNull();
    process.env["AI_TRANSCRIBE_MODEL"] = "stt";
    expect(getTranscribeConfig()).toEqual({
      baseUrl: "https://api.example.com/v1",
      headers: { Authorization: "Bearer k" },
      model: "stt",
    });
  });

  it("can use a separate provider just for voice", () => {
    process.env["AI_API_KEY"] = "k";
    process.env["AI_BASE_URL"] = "https://chat.example.com/v1";
    process.env["AI_CHAT_MODEL"] = "m1";
    process.env["AI_TRANSCRIBE_API_KEY"] = "voice-k";
    process.env["AI_TRANSCRIBE_BASE_URL"] = "https://voice.example.com/v1";
    process.env["AI_TRANSCRIBE_MODEL"] = "stt";
    expect(getTranscribeConfig()?.baseUrl).toBe("https://voice.example.com/v1");
    expect(getTranscribeConfig()?.headers).toEqual({ Authorization: "Bearer voice-k" });
  });
});
