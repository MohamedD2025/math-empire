export const DAILY_CHALLENGE_MAX_WRONG_ATTEMPTS = 2;
export const DAILY_WRONG_ATTEMPT_MARKERS = [-2147483646, -2147483645] as const;
export const DAILY_LOCKED_MARKER = -2147483644;

const RESERVED_MARKERS = new Set<number>([
  ...DAILY_WRONG_ATTEMPT_MARKERS,
  DAILY_LOCKED_MARKER,
]);

export function addDailyAttemptMarkers(questionIds: number[]) {
  if (questionIds.length !== 1 || RESERVED_MARKERS.has(questionIds[0]!)) {
    return questionIds;
  }
  return [questionIds[0]!, ...DAILY_WRONG_ATTEMPT_MARKERS];
}

export function isDailyChallengeLocked(questionIds: number[]) {
  return questionIds.includes(DAILY_LOCKED_MARKER);
}

export function getDailyAttemptsRemaining(questionIds: number[]) {
  if (isDailyChallengeLocked(questionIds)) return 0;
  return DAILY_WRONG_ATTEMPT_MARKERS.filter((marker) => questionIds.includes(marker)).length;
}

export function consumeDailyWrongAttempt(questionIds: number[]) {
  if (isDailyChallengeLocked(questionIds)) {
    return { questionIds, attemptsRemaining: 0, locked: true };
  }

  const questionId = questionIds[0];
  if (questionId === undefined || RESERVED_MARKERS.has(questionId)) {
    return { questionIds, attemptsRemaining: 0, locked: true };
  }

  const remainingMarkers = DAILY_WRONG_ATTEMPT_MARKERS.filter((marker) =>
    questionIds.includes(marker),
  );

  if (remainingMarkers.length > 1) {
    const updatedQuestionIds = [
      questionId,
      ...remainingMarkers.slice(1),
    ];
    return {
      questionIds: updatedQuestionIds,
      attemptsRemaining: remainingMarkers.length - 1,
      locked: false,
    };
  }

  return {
    questionIds: [questionId, DAILY_LOCKED_MARKER],
    attemptsRemaining: 0,
    locked: true,
  };
}
