import { describe, expect, it } from "vitest";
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

describe("srs.service", () => {
  it("normalizes explicit ratings and legacy difficulty values", () => {
    expect(normalizeRating({ rating: "again" })).toBe("again");
    expect(normalizeRating({ rating: "HARD" })).toBe("hard");
    expect(normalizeRating({ rating: "good" })).toBe("good");
    expect(normalizeRating({ rating: "easy" })).toBe("easy");
    expect(normalizeRating({ difficulty: "hard" })).toBe("again");
    expect(normalizeRating({ difficulty: "medium" })).toBe("good");
    expect(normalizeRating({ difficulty: "easy" })).toBe("easy");
    expect(normalizeRating({ rating: "invalid" })).toBeNull();
    expect(normalizeRating({})).toBeNull();
  });

  it("handles new cards rated again, hard, and easy", () => {
    const newAgain = calculateNextReview(NEW_CARD, "again", NOW);
    expect(newAgain.repetitions).toBe(0);
    expect(newAgain.lapses).toBe(0);
    expect(newAgain.state).toBe("learning");
    expect(newAgain.intervalDays).toBe(0);
    expect(newAgain.easeFactor).toBe(2.3);
    expect(newAgain.nextReview.getTime() - NOW.getTime()).toBe(10 * 60 * 1000);

    const newHard = calculateNextReview(NEW_CARD, "hard", NOW);
    expect(newHard.repetitions).toBe(1);
    expect(newHard.intervalDays).toBe(1);
    expect(newHard.state).toBe("learning");
    expect(newHard.easeFactor).toBe(2.35);

    const newEasy = calculateNextReview(NEW_CARD, "easy", NOW);
    expect(newEasy.repetitions).toBe(1);
    expect(newEasy.intervalDays).toBe(4);
    expect(newEasy.state).toBe("review");
    expect(newEasy.easeFactor).toBe(2.65);
  });

  it("progresses multi-step good intervals (1 -> 6 -> 15)", () => {
    const step1 = calculateNextReview(NEW_CARD, "good", NOW);
    expect(step1.repetitions).toBe(1);
    expect(step1.intervalDays).toBe(1);
    expect(step1.state).toBe("learning");
    expect(step1.easeFactor).toBe(2.5);

    const step2 = calculateNextReview(step1, "good", NOW);
    expect(step2.repetitions).toBe(2);
    expect(step2.intervalDays).toBe(6);
    expect(step2.state).toBe("review");

    const step3 = calculateNextReview(step2, "good", NOW);
    expect(step3.repetitions).toBe(3);
    expect(step3.intervalDays).toBe(15);
    expect(step3.state).toBe("review");
  });

  it("resets repetitions and increments lapses with EF floor 1.3 on review lapse", () => {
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
    expect(lapsed.repetitions).toBe(0);
    expect(lapsed.lapses).toBe(2);
    expect(lapsed.state).toBe("relearning");
    expect(lapsed.intervalDays).toBe(0);
    expect(lapsed.easeFactor).toBe(1.3);
    expect(lapsed.nextReview.getTime() - NOW.getTime()).toBe(10 * 60 * 1000);
  });
});
