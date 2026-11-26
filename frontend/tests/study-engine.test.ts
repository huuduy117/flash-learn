import assert from "node:assert/strict";
import {
  buildQuizOptions,
  evaluateTypedAnswer,
  extractClozeExercise,
  filterCardsByScope,
  levenshteinDistance,
  normalizeAnswerText,
} from "../lib/study-engine";
import type { StudyCardItem } from "../lib/types";

const makeCard = (
  id: string,
  front: string,
  back: string,
  extra: Partial<StudyCardItem> = {},
): StudyCardItem => ({
  id,
  deckId: "1",
  front,
  back,
  difficulty: "medium",
  repetitions: 1,
  easeFactor: 2.5,
  createdAt: new Date("2026-11-26T00:00:00Z"),
  ...extra,
});

function runTests() {
  // 1. normalizeAnswerText & levenshteinDistance
  assert.equal(normalizeAnswerText("  Hello, World!  "), "hello, world");
  assert.equal(levenshteinDistance("kitten", "sitting"), 3);
  assert.equal(levenshteinDistance("same", "same"), 0);

  // 2. evaluateTypedAnswer
  assert.equal(evaluateTypedAnswer("Ephemeral", "**Ephemeral**!").status, "exact");
  assert.equal(evaluateTypedAnswer("ephemerl", "ephemeral").status, "close");
  assert.equal(evaluateTypedAnswer("fast", "quick / fast").status, "exact");
  assert.equal(evaluateTypedAnswer("completely wrong", "ephemeral").status, "wrong");

  // 3. buildQuizOptions
  const pool: StudyCardItem[] = [
    makeCard("1", "Ephemeral", "Short-lived"),
    makeCard("2", "Ubiquitous", "Present everywhere"),
    makeCard("3", "Pragmatic", "Practical"),
    makeCard("4", "Resilient", "Able to recover"),
    makeCard("5", "Duplicate", "Short-lived"), // duplicate back text should be skipped
  ];

  const options = buildQuizOptions(pool[0], pool, false, 4, () => 0.42);
  assert.equal(options.length, 4);
  assert.equal(options.filter((o) => o.isCorrect).length, 1);
  assert.equal(options.find((o) => o.isCorrect)?.text, "Short-lived");
  assert.equal(new Set(options.map((o) => o.text)).size, 4);

  const reversedOptions = buildQuizOptions(pool[0], pool, true, 4, () => 0.1);
  assert.equal(reversedOptions.find((o) => o.isCorrect)?.text, "Ephemeral");

  // 4. extractClozeExercise
  const explicitCloze = extractClozeExercise(
    makeCard("10", "HTTP {{c1::429::status}} means Too Many Requests", "Rate limit"),
  );
  assert.ok(explicitCloze);
  assert.equal(explicitCloze.isSynthetic, false);
  assert.equal(explicitCloze.blanks[0].answer, "429");
  assert.equal(explicitCloze.blanks[0].hint, "status");

  const syntheticCloze = extractClozeExercise(
    makeCard("11", "ephemeral", "ngắn ngủi", {
      metadata: {
        examples: [{ sentence: "Fame is often ephemeral in the digital age." }],
      },
    }),
  );
  assert.ok(syntheticCloze);
  assert.equal(syntheticCloze.isSynthetic, true);
  assert.equal(
    syntheticCloze.promptText,
    "Fame is often {{c1::ephemeral}} in the digital age.",
  );

  const noCloze = extractClozeExercise(makeCard("12", "Recursion", "Self-reference"));
  assert.equal(noCloze, null);

  // 5. filterCardsByScope
  const due = [pool[0]];
  const all = [
    pool[0],
    makeCard("6", "Hard term", "Hard def", { difficulty: "hard" }),
    makeCard("7", "Lapsed term", "Lapsed def", { lapses: 2, state: "relearning" }),
  ];
  assert.equal(filterCardsByScope(due, all, "due").length, 1);
  assert.equal(filterCardsByScope(due, all, "cram-all").length, 3);
  assert.equal(filterCardsByScope(due, all, "cram-hard").length, 2);

  console.log("All study engine tests passed (5/5 groups).");
}

runTests();
