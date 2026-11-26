export type ReviewRating = "again" | "hard" | "good" | "easy";
export type CardState = "new" | "learning" | "review" | "relearning";

export interface SrsCardInput {
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
  lapses: number;
  state: CardState;
}

export interface SrsScheduleResult {
  rating: ReviewRating;
  difficulty: "easy" | "medium" | "hard";
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
  lapses: number;
  state: CardState;
  nextReview: Date;
}

const VALID_RATINGS = new Set<ReviewRating>(["again", "hard", "good", "easy"]);
const VALID_STATES = new Set<CardState>([
  "new",
  "learning",
  "review",
  "relearning",
]);

const LEGACY_DIFFICULTY_MAP: Record<string, ReviewRating> = {
  hard: "again",
  medium: "good",
  easy: "easy",
};

const round2 = (value: number): number => Math.round(value * 100) / 100;

const addDays = (base: Date, days: number): Date =>
  new Date(base.getTime() + days * 24 * 60 * 60 * 1000);

/**
 * Normalize explicit SM-2 review ratings or legacy difficulty labels.
 */
export function normalizeRating(input: {
  rating?: unknown;
  difficulty?: unknown;
}): ReviewRating | null {
  if (typeof input.rating === "string") {
    const normalized = input.rating.trim().toLowerCase() as ReviewRating;
    if (VALID_RATINGS.has(normalized)) {
      return normalized;
    }
  }

  if (typeof input.difficulty === "string") {
    const mapped =
      LEGACY_DIFFICULTY_MAP[input.difficulty.trim().toLowerCase()];
    if (mapped) {
      return mapped;
    }
  }

  return null;
}

/**
 * Normalize a raw DB state value into a valid CardState.
 */
export function normalizeCardState(state: unknown): CardState {
  if (typeof state === "string" && VALID_STATES.has(state as CardState)) {
    return state as CardState;
  }
  return "new";
}

/**
 * Compute the next SM-2 scheduling state for a flashcard review.
 */
export function calculateNextReview(
  card: SrsCardInput,
  rating: ReviewRating,
  now: Date = new Date(),
): SrsScheduleResult {
  const rawEf = Number(card.easeFactor);
  const ef = Math.max(1.3, Number.isFinite(rawEf) && rawEf > 0 ? rawEf : 2.5);
  const reps = Math.max(0, Math.floor(Number(card.repetitions) || 0));
  const rawInterval = Number(card.intervalDays);
  const prevInterval =
    Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : 0;
  const lapses = Math.max(0, Math.floor(Number(card.lapses) || 0));
  const currentState = normalizeCardState(card.state);

  if (rating === "again") {
    const isReviewLapse = currentState === "review" || reps > 0;
    return {
      rating,
      difficulty: "hard",
      repetitions: 0,
      easeFactor: Math.max(1.3, round2(ef - 0.2)),
      intervalDays: 0,
      lapses: isReviewLapse ? lapses + 1 : lapses,
      state: isReviewLapse ? "relearning" : "learning",
      nextReview: new Date(now.getTime() + 10 * 60 * 1000),
    };
  }

  if (rating === "hard") {
    const easeFactor = Math.max(1.3, round2(ef - 0.15));
    const repetitions = reps === 0 ? 1 : reps + 1;
    const intervalDays =
      reps === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2 * 10) / 10);
    const state: CardState = reps === 0 ? "learning" : "review";

    return {
      rating,
      difficulty: "hard",
      repetitions,
      easeFactor,
      intervalDays,
      lapses,
      state,
      nextReview: addDays(now, intervalDays),
    };
  }

  if (rating === "good") {
    const easeFactor = Math.max(1.3, round2(ef));
    let repetitions: number;
    let intervalDays: number;
    let state: CardState;

    if (reps === 0) {
      repetitions = 1;
      intervalDays = 1;
      state = "learning";
    } else if (reps === 1) {
      repetitions = 2;
      intervalDays = 6;
      state = "review";
    } else {
      repetitions = reps + 1;
      intervalDays = Math.max(
        Math.ceil(prevInterval) + 1,
        Math.round(prevInterval * ef),
      );
      state = "review";
    }

    return {
      rating,
      difficulty: "medium",
      repetitions,
      easeFactor,
      intervalDays,
      lapses,
      state,
      nextReview: addDays(now, intervalDays),
    };
  }

  // rating === "easy"
  const easeFactor = Math.max(1.3, round2(ef + 0.15));
  let repetitions: number;
  let intervalDays: number;

  if (reps === 0) {
    repetitions = 1;
    intervalDays = 4;
  } else if (reps === 1) {
    repetitions = 2;
    intervalDays = 8;
  } else {
    repetitions = reps + 1;
    intervalDays = Math.max(
      Math.ceil(prevInterval) + 2,
      Math.round(prevInterval * ef * 1.3),
    );
  }

  return {
    rating,
    difficulty: "easy",
    repetitions,
    easeFactor,
    intervalDays,
    lapses,
    state: "review",
    nextReview: addDays(now, intervalDays),
  };
}
