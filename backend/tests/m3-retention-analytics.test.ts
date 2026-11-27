import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  formatCardsToDelimited,
  mapRowsToCards,
  parseAnkiApkg,
  parseDelimitedText,
  parseJsonImport,
  parseQuizletText,
  suggestColumnMapping,
} from "../services/import-export.service";
import {
  buildDailySeries,
  buildForecastSeries,
  calculateStreakUpdate,
} from "../services/analytics.service";
import {
  getLocalHourInTimezone,
  isUserDueForReminder,
  isValidTimezone,
} from "../services/reminder.service";
import { getStarterDeckTemplate } from "../services/starter-decks";
import { normalizeBulkCardItem } from "../db/queries";
import {
  importCommitSchema,
  onboardingCompleteSchema,
  updatePreferencesSchema,
} from "../shared/schemas";

function buildSingleEntryZip(fileName: string, payload: Buffer): Buffer {
  const nameBuf = Buffer.from(fileName, "utf8");
  const compressed = deflateRawSync(payload);

  const localHeader = Buffer.alloc(30 + nameBuf.length);
  localHeader.writeUInt32LE(0x04034b50, 0);
  localHeader.writeUInt16LE(20, 4);
  localHeader.writeUInt16LE(8, 8); // deflate
  localHeader.writeUInt32LE(compressed.length, 18);
  localHeader.writeUInt32LE(payload.length, 22);
  localHeader.writeUInt16LE(nameBuf.length, 26);
  nameBuf.copy(localHeader, 30);

  const cdOffset = localHeader.length + compressed.length;
  const centralDir = Buffer.alloc(46 + nameBuf.length);
  centralDir.writeUInt32LE(0x02014b50, 0);
  centralDir.writeUInt16LE(20, 4);
  centralDir.writeUInt16LE(20, 6);
  centralDir.writeUInt16LE(8, 10);
  centralDir.writeUInt32LE(compressed.length, 20);
  centralDir.writeUInt32LE(payload.length, 24);
  centralDir.writeUInt16LE(nameBuf.length, 28);
  centralDir.writeUInt32LE(0, 42); // local header offset
  nameBuf.copy(centralDir, 46);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(cdOffset, 16);

  return Buffer.concat([localHeader, compressed, centralDir, eocd]);
}

describe("CSV / TSV / Quizlet / JSON import & export", () => {
  it("parses RFC-4180 CSV with BOM, quoted commas, escaped quotes, and maps columns", () => {
    const csv = `\uFEFFterm,meaning,hint\n"hello, world","greeting ""warmly""",casual\nfarewell,goodbye,`;
    const parsed = parseDelimitedText(csv);
    expect(parsed.delimiter).toBe(",");

    const suggested = suggestColumnMapping(parsed.rows);
    expect(suggested.mapping.hasHeader).toBe(true);
    expect(suggested.mapping.frontIndex).toBe(0);
    expect(suggested.mapping.backIndex).toBe(1);
    expect(suggested.mapping.hintIndex).toBe(2);

    const cards = mapRowsToCards(suggested.dataRows, suggested.mapping);
    expect(cards).toHaveLength(2);
    expect(cards[0].front).toBe("hello, world");
    expect(cards[0].back).toBe('greeting "warmly"');
    expect(cards[0].hint).toBe("casual");

    const exported = formatCardsToDelimited(cards, ",");
    const reImported = parseDelimitedText(exported);
    expect(reImported.rows).toHaveLength(3); // header + 2 rows
  });

  it("parses Quizlet copy-paste with auto delimiter", () => {
    const raw = "ephemeral\tlasting a very short time\nresilient - recovers fast";
    const cards = parseQuizletText(raw, "auto");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      front: "ephemeral",
      back: "lasting a very short time",
    });
    expect(cards[1]).toMatchObject({
      front: "resilient",
      back: "recovers fast",
    });
  });

  it("parses FlashLearn multi-deck JSON exports and plain arrays", () => {
    const multiDeck = JSON.stringify({
      exportedAt: "2026-11-27T00:00:00Z",
      decks: [
        {
          name: "Core SQL",
          deckType: "knowledge",
          cards: [{ front: "ACID", back: "Atomicity, Consistency, Isolation, Durability" }],
        },
      ],
    });
    const parsed = parseJsonImport(multiDeck);
    expect(parsed.deckMeta?.name).toBe("Core SQL");
    expect(parsed.cards).toHaveLength(1);

    const arrayImport = parseJsonImport('[{"question":"Q","answer":"A"}]');
    expect(arrayImport.cards[0]).toMatchObject({ front: "Q", back: "A" });
  });

  it("parses a real Anki .apkg archive using node:sqlite", async () => {
    const sqlite = (await import("node:sqlite" as string)) as {
      DatabaseSync: new (filename: string) => {
        exec: (sql: string) => void;
        prepare: (sql: string) => { run: (...args: unknown[]) => void };
        close: () => void;
      };
    };

    const tempDb = path.join(os.tmpdir(), `apkg_test_${crypto.randomUUID()}.sqlite`);
    try {
      const db = new sqlite.DatabaseSync(tempDb);
      db.exec("CREATE TABLE col (decks TEXT); CREATE TABLE notes (flds TEXT);");
      db.prepare("INSERT INTO col (decks) VALUES (?)").run(
        JSON.stringify({ "1": { name: "Default" }, "2": { name: "JLPT N5 Verbs" } }),
      );
      db.prepare("INSERT INTO notes (flds) VALUES (?)").run(
        "<b>食べる</b>\x1fTo eat<br>ta-be-ru\x1fIchidan verb",
      );
      db.prepare("INSERT INTO notes (flds) VALUES (?)").run(
        "{{c1::飲む}} is to drink\x1fTo drink\x1f",
      );
      db.close();

      const sqliteBytes = fs.readFileSync(tempDb);
      const apkgBuf = buildSingleEntryZip("collection.anki21", sqliteBytes);

      const parsed = await parseAnkiApkg(apkgBuf);
      expect(parsed.deckName).toBe("JLPT N5 Verbs");
      expect(parsed.cards).toHaveLength(2);
      expect(parsed.cards[0].front).toBe("食べる");
      expect(parsed.cards[0].back).toBe("To eat\nta-be-ru");
      expect(parsed.cards[0].hint).toBe("Ichidan verb");
      expect(parsed.cards[1].cardType).toBe("cloze");
    } finally {
      fs.rmSync(tempDb, { force: true });
    }
  });
});

describe("Streak freeze & analytics series", () => {
  it("consumes a streak freeze when missing exactly one day", () => {
    expect(
      calculateStreakUpdate({ currentStreak: 5, daysDiff: 0, streakFreezes: 1 }),
    ).toEqual({ streak: 5, changed: false, freezeUsed: false, remainingFreezes: 1 });

    expect(
      calculateStreakUpdate({ currentStreak: 5, daysDiff: 1, streakFreezes: 1 }),
    ).toEqual({ streak: 6, changed: true, freezeUsed: false, remainingFreezes: 1 });

    expect(
      calculateStreakUpdate({ currentStreak: 5, daysDiff: 2, streakFreezes: 1 }),
    ).toEqual({ streak: 6, changed: true, freezeUsed: true, remainingFreezes: 0 });

    expect(
      calculateStreakUpdate({ currentStreak: 5, daysDiff: 2, streakFreezes: 0 }),
    ).toEqual({ streak: 1, changed: true, freezeUsed: false, remainingFreezes: 0 });

    expect(
      calculateStreakUpdate({ currentStreak: 5, daysDiff: 3, streakFreezes: 2 }),
    ).toEqual({ streak: 1, changed: true, freezeUsed: false, remainingFreezes: 2 });
  });

  it("gap-fills daily review history and 14-day due forecast", () => {
    const now = new Date("2026-11-27T12:00:00Z");
    const history = buildDailySeries([{ date: "2026-11-26", count: 12, passed: 10 }], 3, now);
    expect(history).toEqual([
      { date: "2026-11-25", count: 0, passed: 0 },
      { date: "2026-11-26", count: 12, passed: 10 },
      { date: "2026-11-27", count: 0, passed: 0 },
    ]);

    const forecast = buildForecastSeries([{ date: "2026-11-28", count: 7 }], 3, now);
    expect(forecast).toEqual([
      { date: "2026-11-27", count: 0 },
      { date: "2026-11-28", count: 7 },
      { date: "2026-11-29", count: 0 },
    ]);
  });
});

describe("Email study reminders & onboarding starter decks", () => {
  it("validates timezones and evaluates reminder eligibility + 20h cooldown", () => {
    expect(isValidTimezone("Asia/Ho_Chi_Minh")).toBe(true);
    expect(isValidTimezone("Invalid/Zone_123")).toBe(false);

    // 12:00 UTC === 19:00 Asia/Ho_Chi_Minh (UTC+7)
    const now = new Date("2026-11-27T12:00:00Z");
    expect(getLocalHourInTimezone(now, "Asia/Ho_Chi_Minh")).toBe(19);

    expect(
      isUserDueForReminder({
        now,
        timezone: "Asia/Ho_Chi_Minh",
        reminderHour: 19,
        lastReminderSentAt: null,
        dueCount: 8,
        streak: 3,
        lastStudyDate: "2026-11-26",
      }),
    ).toBe(true);

    // Within 20h cooldown -> skip
    expect(
      isUserDueForReminder({
        now,
        timezone: "Asia/Ho_Chi_Minh",
        reminderHour: 19,
        lastReminderSentAt: new Date("2026-11-27T05:00:00Z"),
        dueCount: 8,
        streak: 3,
        lastStudyDate: "2026-11-26",
      }),
    ).toBe(false);

    // Already studied today and 0 due -> skip
    expect(
      isUserDueForReminder({
        now,
        timezone: "Asia/Ho_Chi_Minh",
        reminderHour: 19,
        lastReminderSentAt: null,
        dueCount: 0,
        streak: 4,
        lastStudyDate: "2026-11-27",
      }),
    ).toBe(false);
  });

  it("provides 10 starter cards for both tracks", () => {
    const langDeck = getStarterDeckTemplate({ track: "language", targetLang: "ja" });
    expect(langDeck.cards).toHaveLength(10);
    expect(langDeck.deckType).toBe("language");

    const knowDeck = getStarterDeckTemplate({ track: "knowledge", topic: "PostgreSQL" });
    expect(knowDeck.cards).toHaveLength(10);
    expect(knowDeck.deckType).toBe("knowledge");
  });

  it("validates M3 shared Zod schemas", () => {
    expect(
      updatePreferencesSchema.safeParse({
        dailyGoal: 30,
        emailRemindersEnabled: true,
        reminderHour: 20,
        timezone: "Asia/Ho_Chi_Minh",
      }).success,
    ).toBe(true);

    expect(
      onboardingCompleteSchema.safeParse({
        track: "knowledge",
        dailyGoal: 15,
      }).success,
    ).toBe(true);

    expect(
      importCommitSchema.safeParse({
        cards: [{ front: "Q", back: "A" }],
      }).success,
    ).toBe(false);
  });

  it("normalizes both flat and nested extras bulk insert items without dropping fields", () => {
    const flatNormalized = normalizeBulkCardItem({
      front: "serendipity",
      back: "happy accident",
      difficulty: "hard",
      cardType: "vocabulary",
      hint: "often unplanned",
      explanation: "Coined by Horace Walpole",
      imageUrl: "https://example.com/a.png",
      audioUrl: "https://example.com/a.mp3",
      metadata: { phonetic: "/ˌser.ənˈdɪp.ə.ti/" },
    });

    expect(flatNormalized).toEqual({
      front: "serendipity",
      back: "happy accident",
      difficulty: "hard",
      cardType: "vocabulary",
      hint: "often unplanned",
      explanation: "Coined by Horace Walpole",
      imageUrl: "https://example.com/a.png",
      audioUrl: "https://example.com/a.mp3",
      metadata: JSON.stringify({ phonetic: "/ˌser.ənˈdɪp.ə.ti/" }),
    });

    const nestedNormalized = normalizeBulkCardItem({
      front: "Q",
      back: "A",
      cardType: "basic",
      hint: "flat hint",
      extras: {
        cardType: "cloze",
        hint: "nested hint",
        explanation: "nested explanation",
        metadata: { sourceRef: "ch1" },
      },
    });

    expect(nestedNormalized).toEqual({
      front: "Q",
      back: "A",
      difficulty: "medium",
      cardType: "cloze",
      hint: "nested hint",
      explanation: "nested explanation",
      imageUrl: null,
      audioUrl: null,
      metadata: JSON.stringify({ sourceRef: "ch1" }),
    });

    const defaultNormalized = normalizeBulkCardItem({
      front: "Front",
      back: "Back",
    });

    expect(defaultNormalized).toEqual({
      front: "Front",
      back: "Back",
      difficulty: "medium",
      cardType: "basic",
      hint: null,
      explanation: null,
      imageUrl: null,
      audioUrl: null,
      metadata: "{}",
    });
  });
});
