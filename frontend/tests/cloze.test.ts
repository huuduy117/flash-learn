import assert from "node:assert/strict";
import {
  hasClozeSyntax,
  parseClozeSegments,
  stripMarkupForSpeech,
} from "../lib/cloze";

function runTests() {
  // 1. hasClozeSyntax
  assert.equal(hasClozeSyntax("Plain text"), false);
  assert.equal(hasClozeSyntax("HTTP {{c1::429}} means Too Many Requests"), true);
  assert.equal(hasClozeSyntax("Shorthand {{closure}} syntax"), true);

  // 2. parseClozeSegments — {{c1::answer}}, {{c2::answer::hint}}, {{answer}}
  const segs = parseClozeSegments(
    "Use {{c1::useMemo}} for {{c2::expensive computations::React hook}} and {{caching}}.",
  );
  assert.deepEqual(segs, [
    { type: "text", content: "Use " },
    { type: "cloze", index: 1, answer: "useMemo", hint: undefined },
    { type: "text", content: " for " },
    {
      type: "cloze",
      index: 2,
      answer: "expensive computations",
      hint: "React hook",
    },
    { type: "text", content: " and " },
    { type: "cloze", index: 3, answer: "caching", hint: undefined },
    { type: "text", content: "." },
  ]);

  // 3. stripMarkupForSpeech
  const clean = stripMarkupForSpeech(
    "### **Ephemeral** means {{c1::short-lived::adj}} in `React` and $O(n)$.",
  );
  assert.equal(clean, "Ephemeral means short-lived in React and O(n).");

  console.log("All cloze & speech markup tests passed (3/3 groups).");
}

runTests();
