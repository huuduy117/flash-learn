import assert from "node:assert/strict";
import {
  normalizeCardMetadata,
  normalizeCardType,
  normalizeDeckType,
  normalizeLangCode,
  normalizeTags,
} from "../services/content.service";

function runTests() {
  // 1. normalizeDeckType
  assert.equal(normalizeDeckType("language"), "language");
  assert.equal(normalizeDeckType("LANGUAGE"), "language");
  assert.equal(normalizeDeckType("knowledge"), "knowledge");
  assert.equal(normalizeDeckType("unknown"), "knowledge");
  assert.equal(normalizeDeckType(undefined), "knowledge");

  // 2. normalizeCardType
  assert.equal(normalizeCardType("vocabulary"), "vocabulary");
  assert.equal(normalizeCardType("CLOZE"), "cloze");
  assert.equal(normalizeCardType("concept"), "concept");
  assert.equal(normalizeCardType("bad", "vocabulary"), "vocabulary");

  // 3. normalizeLangCode
  assert.equal(normalizeLangCode("EN"), "en");
  assert.equal(normalizeLangCode(" vi "), "vi");
  assert.equal(normalizeLangCode("x"), null);
  assert.equal(normalizeLangCode(""), null);

  // 4. normalizeTags
  assert.deepEqual(
    normalizeTags(" IELTS, Speaking , ielts,  Grammar "),
    ["ielts", "speaking", "grammar"],
  );
  assert.deepEqual(normalizeTags(["React", "react", "TS"]), ["react", "ts"]);
  assert.equal(
    normalizeTags(
      Array.from({ length: 15 }, (_, i) => `tag-${i}`),
    ).length,
    10,
  );

  // 5. normalizeCardMetadata
  const meta = normalizeCardMetadata({
    phonetic: "  /ˈɛp.ɪk/ ",
    partOfSpeech: "adjective",
    examples: [
      { sentence: "An epic journey.", translation: "Một hành trình sử thi." },
      { sentence: "" },
    ],
    synonyms: ["grand", "Grand", "heroic"],
  });
  assert.equal(meta.phonetic, "/ˈɛp.ɪk/");
  assert.equal(meta.partOfSpeech, "adjective");
  assert.deepEqual(meta.examples, [
    { sentence: "An epic journey.", translation: "Một hành trình sử thi." },
  ]);
  assert.deepEqual(meta.synonyms, ["grand", "heroic"]);

  assert.deepEqual(normalizeCardMetadata("not-json"), {});

  console.log("All content service tests passed (5/5 groups).");
}

runTests();
