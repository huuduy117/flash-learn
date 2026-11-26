import assert from "node:assert/strict";
import {
  calculateNextReview,
  normalizeRating,
  type SrsCardInput,
} from "../services/srs.service";

const NOW = new Date("2026-11-26T12:00:00.000Z");

const NEW_CARD: SrsCardInput = {
  repetitions: 0,
  easeFactor: 2.5,
  intervalDays: 0,
  lapses: 0,
  state: "new",
};

function runTests() {
  // 1. normalizeRating — explicit ratings and legacy difficulty fallback
  assert.equal(normalizeRating({ rating: "again" }), "again");
  assert.equal(normalizeRating({ rating: "HARD" }), "hard");
  assert.equal(normalizeRating({ rating: "good" }), "good");
  assert.equal(normalizeRating({ rating: "easy" }), "easy");
  assert.equal(normalizeRating({ difficulty: "hard" }), "again");
  assert.equal(normalizeRating({ difficulty: "medium" }), "good");
  assert.equal(normalizeRating({ difficulty: "easy" }), "easy");
  assert.equal(normalizeRating({ rating: "invalid" }), null);
  assert.equal(normalizeRating({}), null);

  // 2. New card rated "again"
  const newAgain = calculateNextReview(NEW_CARD, "again", NOW);
  assert.equal(newAgain.repetitions, 0);
  assert.equal(newAgain.lapses, 0);
  assert.equal(newAgain.state, "learning");
  assert.equal(newAgain.intervalDays, 0);
  assert.equal(newAgain.easeFactor, 2.3);
  assert.equal(
    newAgain.nextReview.getTime() - NOW.getTime(),
    10 * 60 * 1000,
  );

  // 3. New card rated "hard"
  const newHard = calculateNextReview(NEW_CARD, "hard", NOW);
  assert.equal(newHard.repetitions, 1);
  assert.equal(newHard.intervalDays, 1);
  assert.equal(newHard.state, "learning");
  assert.equal(newHard.easeFactor, 2.35);

  // 4. New card rated "easy"
  const newEasy = calculateNextReview(NEW_CARD, "easy", NOW);
  assert.equal(newEasy.repetitions, 1);
  assert.equal(newEasy.intervalDays, 4);
  assert.equal(newEasy.state, "review");
  assert.equal(newEasy.easeFactor, 2.65);

  // 5. Multi-step "good" interval progression: 1 -> 6 -> 15
  const step1 = calculateNextReview(NEW_CARD, "good", NOW);
  assert.equal(step1.repetitions, 1);
  assert.equal(step1.intervalDays, 1);
  assert.equal(step1.state, "learning");
  assert.equal(step1.easeFactor, 2.5);

  const step2 = calculateNextReview(
    {
      repetitions: step1.repetitions,
      easeFactor: step1.easeFactor,
      intervalDays: step1.intervalDays,
      lapses: step1.lapses,
      state: step1.state,
    },
    "good",
    NOW,
  );
  assert.equal(step2.repetitions, 2);
  assert.equal(step2.intervalDays, 6);
  assert.equal(step2.state, "review");

  const step3 = calculateNextReview(
    {
      repetitions: step2.repetitions,
      easeFactor: step2.easeFactor,
      intervalDays: step2.intervalDays,
      lapses: step2.lapses,
      state: step2.state,
    },
    "good",
    NOW,
  );
  assert.equal(step3.repetitions, 3);
  assert.equal(step3.intervalDays, 15);
  assert.equal(step3.state, "review");

  // 6. Lapse behavior on a review card rated "again" + EF floor at 1.3
  const lapsed = calculateNextReview(
    {
      repetitions: 3,
      easeFactor: 1.4,
      intervalDays: 15,
      lapses: 1,
      state: "review",
    },
    "again",
    NOW,
  );
  assert.equal(lapsed.repetitions, 0);
  assert.equal(lapsed.lapses, 2);
  assert.equal(lapsed.state, "relearning");
  assert.equal(lapsed.intervalDays, 0);
  assert.equal(lapsed.easeFactor, 1.3);
  assert.equal(
    lapsed.nextReview.getTime() - NOW.getTime(),
    10 * 60 * 1000,
  );

  console.log("All SRS service tests passed (6/6 groups).");
}

runTests();
