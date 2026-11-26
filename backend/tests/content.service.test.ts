import { describe, expect, it } from "vitest";
import {
  normalizeCardMetadata,
  normalizeCardType,
  normalizeDeckType,
  normalizeLangCode,
  normalizeTags,
} from "../services/content.service";

describe("content.service", () => {
  it("normalizes deck types with knowledge fallback", () => {
    expect(normalizeDeckType("language")).toBe("language");
    expect(normalizeDeckType("LANGUAGE")).toBe("language");
    expect(normalizeDeckType("knowledge")).toBe("knowledge");
    expect(normalizeDeckType("unknown")).toBe("knowledge");
    expect(normalizeDeckType(undefined)).toBe("knowledge");
  });

  it("normalizes card types with configurable fallback", () => {
    expect(normalizeCardType("vocabulary")).toBe("vocabulary");
    expect(normalizeCardType("CLOZE")).toBe("cloze");
    expect(normalizeCardType("concept")).toBe("concept");
    expect(normalizeCardType("bad", "vocabulary")).toBe("vocabulary");
  });

  it("normalizes language codes", () => {
    expect(normalizeLangCode("EN")).toBe("en");
    expect(normalizeLangCode(" vi ")).toBe("vi");
    expect(normalizeLangCode("x")).toBeNull();
    expect(normalizeLangCode("")).toBeNull();
  });

  it("deduplicates and caps tags to 10", () => {
    expect(normalizeTags(" IELTS, Speaking , ielts,  Grammar ")).toEqual([
      "ielts",
      "speaking",
      "grammar",
    ]);
    expect(normalizeTags(["React", "react", "TS"])).toEqual(["react", "ts"]);
    expect(
      normalizeTags(Array.from({ length: 15 }, (_, i) => `tag-${i}`)),
    ).toHaveLength(10);
  });

  it("sanitizes card metadata safely", () => {
    const meta = normalizeCardMetadata({
      phonetic: "  /ˈɛp.ɪk/ ",
      partOfSpeech: "adjective",
      examples: [
        { sentence: "An epic journey.", translation: "Một hành trình sử thi." },
        { sentence: "" },
      ],
      synonyms: ["grand", "Grand", "heroic"],
    });
    expect(meta.phonetic).toBe("/ˈɛp.ɪk/");
    expect(meta.partOfSpeech).toBe("adjective");
    expect(meta.examples).toEqual([
      { sentence: "An epic journey.", translation: "Một hành trình sử thi." },
    ]);
    expect(meta.synonyms).toEqual(["grand", "heroic"]);
    expect(normalizeCardMetadata("not-json")).toEqual({});
  });
});
