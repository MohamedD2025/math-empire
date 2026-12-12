import { describe, expect, it } from "vitest";
import {
  addDailyAttemptMarkers,
  consumeDailyWrongAttempt,
  DAILY_CHALLENGE_MAX_WRONG_ATTEMPTS,
  DAILY_LOCKED_MARKER,
  DAILY_WRONG_ATTEMPT_MARKERS,
  getDailyAttemptsRemaining,
  isDailyChallengeLocked,
} from "@/lib/daily-challenge.rules";

describe("daily challenge wrong-attempt rules", () => {
  const questionId = 1234;

  it("grants exactly two wrong attempts for a new daily question", () => {
    const ids = addDailyAttemptMarkers([questionId]);

    expect(DAILY_CHALLENGE_MAX_WRONG_ATTEMPTS).toBe(2);
    expect(ids).toEqual([questionId, ...DAILY_WRONG_ATTEMPT_MARKERS]);
    expect(getDailyAttemptsRemaining(ids)).toBe(2);
  });

  it("consumes one attempt after the first incorrect answer", () => {
    const first = consumeDailyWrongAttempt(addDailyAttemptMarkers([questionId]));

    expect(first.questionIds).toEqual([questionId, DAILY_WRONG_ATTEMPT_MARKERS[1]]);
    expect(first.attemptsRemaining).toBe(1);
    expect(first.locked).toBe(false);
  });

  it("locks the daily challenge after the second incorrect answer", () => {
    const first = consumeDailyWrongAttempt(addDailyAttemptMarkers([questionId]));
    const second = consumeDailyWrongAttempt(first.questionIds);

    expect(second.questionIds).toEqual([questionId, DAILY_LOCKED_MARKER]);
    expect(second.attemptsRemaining).toBe(0);
    expect(second.locked).toBe(true);
    expect(isDailyChallengeLocked(second.questionIds)).toBe(true);
  });

  it("does not consume more attempts after the challenge is locked", () => {
    const locked = [questionId, DAILY_LOCKED_MARKER];
    const next = consumeDailyWrongAttempt(locked);

    expect(next.questionIds).toEqual(locked);
    expect(next.attemptsRemaining).toBe(0);
    expect(next.locked).toBe(true);
  });

  it("does not change the original question ID when tracking attempts", () => {
    const first = consumeDailyWrongAttempt(addDailyAttemptMarkers([questionId]));
    expect(first.questionIds[0]).toBe(questionId);
  });
});
