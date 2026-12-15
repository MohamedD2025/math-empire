import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getConfiguredGeminiApiKeys,
  RetryableGeminiKeyError,
  withGeminiKeyRotation,
} from "@/lib/gemini-key-rotation";

afterEach(() => vi.restoreAllMocks());

describe("Gemini API key rotation", () => {
  it("loads five numbered keys, trims them, and removes duplicates", () => {
    expect(
      getConfiguredGeminiApiKeys({
        GEMINI_API_KEY: " first ",
        GEMINI_API_KEY_2: "second",
        GEMINI_API_KEY_3: " ",
        GEMINI_API_KEY_4: "fourth",
        GEMINI_API_KEY_5: "first",
        AI_API_KEY: "fallback",
      }),
    ).toEqual(["first", "second", "fourth", "fallback"]);
  });

  it("retries a retryable failure with the next key", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const request = vi.fn(async (key: string) => {
      if (key === "first") throw new RetryableGeminiKeyError("quota");
      return "ok";
    });
    await expect(withGeminiKeyRotation(["first", "second"], request)).resolves.toBe("ok");
    expect(request.mock.calls.map(([key]) => key)).toEqual(["first", "second"]);
  });

  it("stops at the first successful key", async () => {
    const request = vi.fn(async () => "ok");
    await expect(withGeminiKeyRotation(["first", "second"], request)).resolves.toBe("ok");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("does not retry non-retryable failures", async () => {
    const request = vi.fn(async () => {
      throw new Error("invalid request");
    });
    await expect(withGeminiKeyRotation(["first", "second"], request)).rejects.toThrow(
      "invalid request",
    );
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("returns the last retryable error when all keys fail", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const request = vi.fn(async (key: string) => {
      throw new RetryableGeminiKeyError(key + " unavailable");
    });
    await expect(withGeminiKeyRotation(["first", "second"], request)).rejects.toThrow(
      "second unavailable",
    );
  });

  it("fails when no keys are configured", async () => {
    await expect(withGeminiKeyRotation([], async () => "never")).rejects.toThrow(
      "مفاتيح Gemini غير مضبوطة",
    );
  });
});

describe("Gemini provider failover", () => {
  it("stops retrying a key when every model returns a provider 5xx error", async () => {
    const { allGeminiModelsReturnedServiceErrors } = await import("@/lib/gemini-key-rotation");
    expect(allGeminiModelsReturnedServiceErrors([503, 503], 2)).toBe(true);
    expect(allGeminiModelsReturnedServiceErrors([502, 504], 2)).toBe(true);
  });

  it("keeps key rotation for quota and mixed failures", async () => {
    const { allGeminiModelsReturnedServiceErrors } = await import("@/lib/gemini-key-rotation");
    expect(allGeminiModelsReturnedServiceErrors([503, 429], 2)).toBe(false);
    expect(allGeminiModelsReturnedServiceErrors([429, 429], 2)).toBe(false);
    expect(allGeminiModelsReturnedServiceErrors([401, 503], 2)).toBe(false);
  });

  it("does not stop before every model has been tried", async () => {
    const { allGeminiModelsReturnedServiceErrors } = await import("@/lib/gemini-key-rotation");
    expect(allGeminiModelsReturnedServiceErrors([503], 2)).toBe(false);
    expect(allGeminiModelsReturnedServiceErrors([], 2)).toBe(false);
  });
});

describe("Gemini connection failover", () => {
  it("stops cycling keys after two consecutive connection failures", async () => {
    const { shouldStopAfterConsecutiveConnectionFailures } = await import("@/lib/gemini-key-rotation");
    expect(shouldStopAfterConsecutiveConnectionFailures(0)).toBe(false);
    expect(shouldStopAfterConsecutiveConnectionFailures(1)).toBe(false);
    expect(shouldStopAfterConsecutiveConnectionFailures(2)).toBe(true);
    expect(shouldStopAfterConsecutiveConnectionFailures(3)).toBe(true);
  });

  it("does not treat invalid counters as repeated connection failures", async () => {
    const { shouldStopAfterConsecutiveConnectionFailures } = await import("@/lib/gemini-key-rotation");
    expect(shouldStopAfterConsecutiveConnectionFailures(-1)).toBe(false);
    expect(shouldStopAfterConsecutiveConnectionFailures(1.5)).toBe(false);
  });
});
