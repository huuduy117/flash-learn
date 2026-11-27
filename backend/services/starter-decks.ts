import type { CardMetadata, CardType, DeckType } from "./content.service";

export interface StarterCardSeed {
  front: string;
  back: string;
  cardType: CardType;
  difficulty: "easy" | "medium" | "hard";
  hint?: string;
  explanation?: string;
  metadata?: CardMetadata;
}

export interface StarterDeckTemplate {
  name: string;
  topic: string;
  description: string;
  deckType: DeckType;
  sourceLang: string | null;
  targetLang: string | null;
  level: string | null;
  tags: string[];
  cards: StarterCardSeed[];
}

const LANGUAGE_JA_CARDS: StarterCardSeed[] = [
  {
    front: "おはようございます",
    back: "Good morning (polite)",
    cardType: "vocabulary",
    difficulty: "easy",
    hint: "Used until around 10–11 AM",
    metadata: {
      phonetic: "o-ha-yō go-za-i-ma-su",
      partOfSpeech: "expression",
      examples: [
        {
          sentence: "先生、おはようございます。",
          translation: "Good morning, teacher.",
        },
      ],
    },
  },
  {
    front: "ありがとうございます",
    back: "Thank you very much",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "a-ri-ga-tō go-za-i-ma-su",
      partOfSpeech: "expression",
      examples: [
        {
          sentence: "手伝ってくれてありがとうございます。",
          translation: "Thank you very much for helping me.",
        },
      ],
    },
  },
  {
    front: "すみません",
    back: "Excuse me / I'm sorry",
    cardType: "vocabulary",
    difficulty: "easy",
    hint: "Also used to get a waiter's attention",
    metadata: {
      phonetic: "su-mi-ma-sen",
      partOfSpeech: "expression",
      examples: [
        {
          sentence: "すみません、駅はどこですか。",
          translation: "Excuse me, where is the station?",
        },
      ],
    },
  },
  {
    front: "これはいくらですか",
    back: "How much is this?",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "ko-re wa i-ku-ra de-su ka",
      partOfSpeech: "phrase",
      examples: [
        {
          sentence: "すみません、これはいくらですか。",
          translation: "Excuse me, how much is this?",
        },
      ],
    },
  },
  {
    front: "駅はどこですか",
    back: "Where is the train station?",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "e-ki wa do-ko de-su ka",
      partOfSpeech: "phrase",
      examples: [
        {
          sentence: "一番近い駅はどこですか。",
          translation: "Where is the nearest station?",
        },
      ],
    },
  },
  {
    front: "水をください",
    back: "Water, please",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "mi-zu o ku-da-sa-i",
      partOfSpeech: "phrase",
      examples: [
        {
          sentence: "お水を一つください。",
          translation: "One water, please.",
        },
      ],
    },
  },
  {
    front: "わかりました",
    back: "I understand / Got it",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "wa-ka-ri-ma-shi-ta",
      partOfSpeech: "verb",
      examples: [
        {
          sentence: "はい、よくわかりました。",
          translation: "Yes, I understand clearly.",
        },
      ],
    },
  },
  {
    front: "わかりません",
    back: "I don't understand",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "wa-ka-ri-ma-sen",
      partOfSpeech: "verb",
      examples: [
        {
          sentence: "すみません、日本語が少しわかりません。",
          translation: "Sorry, I don't quite understand Japanese.",
        },
      ],
    },
  },
  {
    front: "もう一度お願いします",
    back: "One more time, please",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "mō i-chi-do o-ne-ga-i-shi-ma-su",
      partOfSpeech: "phrase",
      examples: [
        {
          sentence: "ゆっくりもう一度お願いします。",
          translation: "Slowly, one more time please.",
        },
      ],
    },
  },
  {
    front: "おいしいです",
    back: "It is delicious",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "o-i-shi-i de-su",
      partOfSpeech: "adjective",
      examples: [
        {
          sentence: "このラーメンはとてもおいしいです。",
          translation: "This ramen is very delicious.",
        },
      ],
    },
  },
];

const LANGUAGE_EN_CARDS: StarterCardSeed[] = [
  {
    front: "clarify",
    back: "To make an idea or statement clearer and easier to understand",
    cardType: "vocabulary",
    difficulty: "easy",
    hint: "Common in meetings & technical specs",
    metadata: {
      phonetic: "/ˈklær.ɪ.faɪ/",
      partOfSpeech: "verb",
      examples: [
        {
          sentence: "Could you clarify what you meant by the second milestone?",
          translation: "Bạn có thể làm rõ ý của bạn về cột mốc thứ hai không?",
        },
      ],
    },
  },
  {
    front: "follow up",
    back: "To check on progress or respond after an earlier conversation",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "/ˈfɒl.oʊ ʌp/",
      partOfSpeech: "phrasal verb",
      examples: [
        {
          sentence: "I will follow up with the design team tomorrow morning.",
          translation: "Tôi sẽ trao đổi lại với nhóm thiết kế vào sáng mai.",
        },
      ],
    },
  },
  {
    front: "prioritize",
    back: "To decide which tasks are most important and handle them first",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/praɪˈɔːr.ə.taɪz/",
      partOfSpeech: "verb",
      examples: [
        {
          sentence: "We need to prioritize reliability before adding new charts.",
          translation: "Chúng ta cần ưu tiên độ ổn định trước khi thêm biểu đồ mới.",
        },
      ],
    },
  },
  {
    front: "feasible",
    back: "Practical and possible to achieve with available resources",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/ˈfiː.zə.bəl/",
      partOfSpeech: "adjective",
      examples: [
        {
          sentence: "Shipping the beta version in two weeks is feasible.",
          translation: "Ra mắt bản beta trong hai tuần là khả thi.",
        },
      ],
    },
  },
  {
    front: "trade-off",
    back: "A balance where you give up one benefit to gain another",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/ˈtreɪd.ɒf/",
      partOfSpeech: "noun",
      examples: [
        {
          sentence: "Caching speeds up reads with the trade-off of stale data.",
          translation: "Cache tăng tốc đọc nhưng đánh đổi bằng việc dữ liệu có thể cũ.",
        },
      ],
    },
  },
  {
    front: "consensus",
    back: "General agreement reached among a group of people",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/kənˈsen.səs/",
      partOfSpeech: "noun",
      examples: [
        {
          sentence: "The team reached a consensus on the API contract.",
          translation: "Cả nhóm đã đạt được đồng thuận về cấu trúc API.",
        },
      ],
    },
  },
  {
    front: "workaround",
    back: "A temporary solution that bypasses a known bug or limitation",
    cardType: "vocabulary",
    difficulty: "easy",
    metadata: {
      phonetic: "/ˈwɜːrk.ə.raʊnd/",
      partOfSpeech: "noun",
      examples: [
        {
          sentence: "Clearing the build cache worked as a quick workaround.",
          translation: "Xóa cache build là cách xử lý tạm thời hiệu quả.",
        },
      ],
    },
  },
  {
    front: "resilient",
    back: "Able to recover quickly from failures, load spikes, or setbacks",
    cardType: "vocabulary",
    difficulty: "hard",
    metadata: {
      phonetic: "/rɪˈzɪl.i.ənt/",
      partOfSpeech: "adjective",
      examples: [
        {
          sentence: "Adding timeouts makes the payment service more resilient.",
          translation: "Thêm timeout giúp dịch vụ thanh toán chịu lỗi tốt hơn.",
        },
      ],
    },
  },
  {
    front: "concise",
    back: "Giving clear information in few words without fluff",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/kənˈsaɪs/",
      partOfSpeech: "adjective",
      examples: [
        {
          sentence: "Write concise flashcard prompts so reviews stay fast.",
          translation: "Hãy viết câu hỏi flashcard súc tích để ôn bài nhanh hơn.",
        },
      ],
    },
  },
  {
    front: "iterate",
    back: "To improve something repeatedly through small feedback cycles",
    cardType: "vocabulary",
    difficulty: "medium",
    metadata: {
      phonetic: "/ˈɪt.ə.reɪt/",
      partOfSpeech: "verb",
      examples: [
        {
          sentence: "Launch a small deck first, then iterate based on retention.",
          translation: "Hãy ra mắt bộ thẻ nhỏ trước rồi cải tiến dần theo tỷ lệ nhớ.",
        },
      ],
    },
  },
];

const KNOWLEDGE_SQL_CARDS: StarterCardSeed[] = [
  {
    front: "What does `EXPLAIN ANALYZE` show in PostgreSQL?",
    back: "Both the query planner's **estimated plan** and the **actual execution time / row counts** obtained by running the query.",
    cardType: "concept",
    difficulty: "medium",
    hint: "Be careful on INSERT/UPDATE/DELETE — wrap in a rolled-back transaction.",
    explanation: "Helps spot sequential scans on large tables and stale planner statistics.",
  },
  {
    front: "Difference between `INNER JOIN` and `LEFT JOIN`?",
    back: "`INNER JOIN` returns only matching rows from both tables; `LEFT JOIN` keeps **all rows from the left table** with `NULL`s when no right row matches.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "Why does `WHERE` vs `HAVING` matter in grouped queries?",
    back: "`WHERE` filters individual rows **before** `GROUP BY`; `HAVING` filters grouped aggregates **after** `GROUP BY`.",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "In a composite index `(user_id, created_at)`, which queries use it efficiently?",
    back: "Queries filtering on `user_id` alone or `(user_id, created_at)` together — due to the **leftmost prefix rule**.",
    cardType: "concept",
    difficulty: "hard",
    hint: "Filtering solely on `created_at` usually cannot use the leftmost key.",
  },
  {
    front: "What is the N+1 query problem?",
    back: "Running `1` query for `N` parent records and then `N` extra queries in a loop to fetch child data instead of one `JOIN` or `WHERE IN (...)`.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "What does ACID stand for in transactions?",
    back: "**Atomicity**, **Consistency**, **Isolation**, and **Durability**.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "When should you prefer keyset (cursor) pagination over `OFFSET`?",
    back: "On large or fast-changing lists, because `OFFSET 10000` still scans and discards 10,000 rows whereas `WHERE id < $cursor` seeks via index.",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "What does `SELECT ... FOR UPDATE` do inside a transaction?",
    back: "Locks the selected rows until `COMMIT` or `ROLLBACK` so concurrent transactions wait instead of overwriting or double-spending the same row.",
    cardType: "concept",
    difficulty: "hard",
  },
  {
    front: "What is `COALESCE(a, b, default)` used for?",
    back: "Returns the **first non-NULL argument** from left to right.",
    cardType: "basic",
    difficulty: "easy",
  },
  {
    front: "Why use parameterized queries (`$1, $2`) instead of string interpolation?",
    back: "Parameters keep user input strictly as data values, **preventing SQL injection** and letting Postgres reuse parsed query plans.",
    cardType: "concept",
    difficulty: "easy",
  },
];

const KNOWLEDGE_CORE_CARDS: StarterCardSeed[] = [
  {
    front: "Why does **Active Recall** beat passive re-reading?",
    back: "Forcing your brain to retrieve an answer strengthens neural pathways and exposes gaps immediately, whereas re-reading creates an illusion of fluency.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "What is the **Spacing Effect** in memory science?",
    back: "Information reviewed over expanding time gaps (`1d → 6d → 15d`) is retained far longer than cramming the same hours in one sitting.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "In SM-2 spaced repetition, what happens when you rate a card **Again**?",
    back: "Repetitions reset to `0`, lapses increment by `1`, and the card returns to relearning so weak items appear frequently until stabilized.",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "What is the **Feynman Technique** for checking true understanding?",
    back: "Explain a concept in **plain, jargon-free language** as if teaching a beginner; wherever you hesitate, you found a knowledge gap.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "What does `unknown` enforce in TypeScript compared to `any`?",
    back: "`unknown` forces **type narrowing** (`typeof`, type guards) before accessing properties or calling methods, keeping type safety intact.",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "What makes an HTTP endpoint **idempotent**?",
    back: "Calling it multiple times with the same inputs or key produces the **same server state** as calling it once (`PUT`, `DELETE`, webhook `event_id` checks).",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "Why store refresh and reset tokens as **SHA-256 hashes** instead of plaintext?",
    back: "If the database is leaked, attackers cannot use hashed tokens directly to hijack sessions or reset passwords.",
    cardType: "concept",
    difficulty: "medium",
  },
  {
    front: "When is **Cloze deletion** (`{{c1::answer}}`) better than a Q&A card?",
    back: "When testing exact syntax, formulas, or key terms inside surrounding context without having to invent an artificial question.",
    cardType: "cloze",
    difficulty: "easy",
    hint: "FlashLearn parses {{c1::...}} automatically in Cloze mode.",
  },
  {
    front: "What is the time complexity of binary search on a sorted array of `N` items?",
    back: "`O(log N)` — each comparison cuts the remaining search space in half.",
    cardType: "concept",
    difficulty: "easy",
  },
  {
    front: "Why keep **one atomic fact** per flashcard?",
    back: "Atomic cards keep review grading honest and fast (< 10s/card); bundled multi-part cards hide weak pieces inside partial recall.",
    cardType: "concept",
    difficulty: "easy",
  },
];

export function getStarterDeckTemplate(input: {
  track: DeckType;
  topic?: string | null;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
}): StarterDeckTemplate {
  const customTopic = input.topic?.trim() || "";

  if (input.track === "language") {
    const target = (input.targetLang || "en").trim().toLowerCase();
    const isJapanese = target === "ja" || customTopic.toLowerCase().includes("japan");

    if (isJapanese) {
      return {
        name: customTopic ? `Starter: ${customTopic}` : "Essential Japanese Phrases",
        topic: customTopic || "Everyday Japanese",
        description: "10 high-frequency phrases with pronunciation and example sentences.",
        deckType: "language",
        sourceLang: input.sourceLang || "en",
        targetLang: "ja",
        level: input.level || "N5",
        tags: ["starter", "japanese", "daily"],
        cards: LANGUAGE_JA_CARDS,
      };
    }

    return {
      name: customTopic ? `Starter: ${customTopic}` : "Core English Vocabulary",
      topic: customTopic || "Practical Communication",
      description: "10 high-utility words & phrasal verbs with IPA and real examples.",
      deckType: "language",
      sourceLang: input.sourceLang || "vi",
      targetLang: input.targetLang || "en",
      level: input.level || "B1",
      tags: ["starter", "vocabulary"],
      cards: LANGUAGE_EN_CARDS,
    };
  }

  const lower = customTopic.toLowerCase();
  if (lower.includes("sql") || lower.includes("postgres") || lower.includes("database")) {
    return {
      name: customTopic ? `Starter: ${customTopic}` : "PostgreSQL & SQL Essentials",
      topic: customTopic || "Databases & SQL",
      description: "10 foundational database, indexing, and transaction cards.",
      deckType: "knowledge",
      sourceLang: null,
      targetLang: null,
      level: input.level || "Intermediate",
      tags: ["starter", "sql", "databases"],
      cards: KNOWLEDGE_SQL_CARDS,
    };
  }

  return {
    name: customTopic ? `Starter: ${customTopic}` : "Learning & Engineering Foundations",
    topic: customTopic || "Core Concepts",
    description: "10 atomic concepts across memory science, TypeScript, and web architecture.",
    deckType: "knowledge",
    sourceLang: null,
    targetLang: null,
    level: input.level || "Beginner",
    tags: ["starter", "fundamentals"],
    cards: KNOWLEDGE_CORE_CARDS,
  };
}
