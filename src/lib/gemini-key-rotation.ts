export class RetryableGeminiKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RetryableGeminiKeyError";
  }
}

export function getConfiguredGeminiApiKeys(env: Record<string, string | undefined>): string[] {
  const names = [
    "GEMINI_API_KEY",
    "GEMINI_API_KEY_2",
    "GEMINI_API_KEY_3",
    "GEMINI_API_KEY_4",
    "GEMINI_API_KEY_5",
    "AI_API_KEY",
  ];
  return [
    ...new Set(names.map((name) => env[name]?.trim()).filter((key): key is string => Boolean(key))),
  ];
}

export async function withGeminiKeyRotation<T>(
  apiKeys: string[],
  request: (apiKey: string, keyIndex: number) => Promise<T>,
): Promise<T> {
  if (apiKeys.length === 0) {
    throw new Error("مفاتيح Gemini غير مضبوطة في إعدادات الخادم.");
  }

  let lastError: unknown;
  for (let keyIndex = 0; keyIndex < apiKeys.length; keyIndex += 1) {
    try {
      return await request(apiKeys[keyIndex]!, keyIndex);
    } catch (error) {
      lastError = error;
      if (!(error instanceof RetryableGeminiKeyError)) throw error;
      if (keyIndex < apiKeys.length - 1) {
        console.warn("Gemini request failed; switching to the next configured key", keyIndex + 2);
      }
    }
  }

  if (lastError instanceof Error) throw lastError;
  throw new Error("تعذّر على مفاتيح Gemini المتاحة معالجة الطلب حاليًا.");
}

/**
 * A provider-side 5xx response is not usually fixed by cycling through more
 * API keys. Stop only after every configured model failed for this key.
 */
export function allGeminiModelsReturnedServiceErrors(
  statuses: number[],
  modelCount: number,
): boolean {
  return (
    Number.isInteger(modelCount) &&
    modelCount > 0 &&
    statuses.length >= modelCount &&
    statuses.slice(0, modelCount).every((status) => status >= 500 && status <= 599)
  );
}

/** Avoid cycling every API key when the provider connection itself is unavailable. */
export function shouldStopAfterConsecutiveConnectionFailures(failures: number): boolean {
  return Number.isInteger(failures) && failures >= 2;
}
