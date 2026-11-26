import type { Flashcard, ReviewRating } from "./types";

function formatInterval(days: number): string {
  if (days <= 0) return "10m";
  if (days < 14) {
    const rounded = Number.isInteger(days) ? days : Math.round(days * 10) / 10;
    return `${rounded}d`;
  }
  if (days < 30) {
    return `${Math.round(days / 7)}w`;
  }
  if (days < 365) {
    return `${Math.round(days / 30)}mo`;
  }
  return `${Math.round((days / 365) * 10) / 10}y`;
}

/**
 * Predict human-readable next review intervals for each rating button,
 * mirroring the backend SM-2 scheduling logic in `srs.service.ts`.
 */
export function getIntervalPreviews(
  card?: Pick<
    Flashcard,
    "repetitions" | "easeFactor" | "intervalDays"
  >,
): Record<ReviewRating, string> {
  const rawEf = Number(card?.easeFactor);
  const ef = Math.max(1.3, Number.isFinite(rawEf) && rawEf > 0 ? rawEf : 2.5);
  const reps = Math.max(0, Math.floor(Number(card?.repetitions) || 0));
  const rawInterval = Number(card?.intervalDays);
  const prevInterval =
    Number.isFinite(rawInterval) && rawInterval > 0 ? rawInterval : 0;

  const hardDays =
    reps === 0 ? 1 : Math.max(1, Math.round(prevInterval * 1.2 * 10) / 10);

  let goodDays: number;
  if (reps === 0) {
    goodDays = 1;
  } else if (reps === 1) {
    goodDays = 6;
  } else {
    goodDays = Math.max(
      Math.ceil(prevInterval) + 1,
      Math.round(prevInterval * ef),
    );
  }

  let easyDays: number;
  if (reps === 0) {
    easyDays = 4;
  } else if (reps === 1) {
    easyDays = 8;
  } else {
    easyDays = Math.max(
      Math.ceil(prevInterval) + 2,
      Math.round(prevInterval * ef * 1.3),
    );
  }

  return {
    again: "10m",
    hard: formatInterval(hardDays),
    good: formatInterval(goodDays),
    easy: formatInterval(easyDays),
  };
}
