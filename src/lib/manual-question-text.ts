/**
 * Splits a bulk text entry into independent questions.
 * A separator is a line made of six or more hyphens (------).
 */
export function splitManualQuestionText(value: string): string[] {
  return value
    .split(/^\s*-{6,}\s*$/m)
    .map((question) => question.trim())
    .filter(Boolean);
}
