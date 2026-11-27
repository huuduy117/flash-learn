// AUTO-GENERATED from shared/schemas.ts — run `npm run sync:shared` at the repo root.
// Do not edit this copy directly.
/**
 * Shared Zod schemas for FlashLearn.
 *
 * WHY THIS FILE EXISTS
 * The frontend (Vercel) and backend (Render) are deployed as two separate
 * projects, so they cannot import each other's source at build time. This file
 * is the single source of truth; `npm run sync:shared` copies it to:
 *   - backend/shared/schemas.ts
 *   - frontend/lib/shared/schemas.ts
 * `backend/tests/shared-schemas.test.ts` fails if a copy drifts.
 *
 * Keep this file free of runtime imports except `zod` so it works in both
 * Node and the browser.
 */
import { z } from "zod";

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export const difficultySchema = z.enum(DIFFICULTIES);
export type Difficulty = z.infer<typeof difficultySchema>;

export const REVIEW_RATINGS = ["again", "hard", "good", "easy"] as const;
export const reviewRatingSchema = z.enum(REVIEW_RATINGS);
export type ReviewRatingInput = z.infer<typeof reviewRatingSchema>;

export const DECK_TYPES = ["language", "knowledge"] as const;
export const deckTypeSchema = z.enum(DECK_TYPES);

export const CARD_TYPES = ["basic", "vocabulary", "cloze", "concept"] as const;
export const cardTypeSchema = z.enum(CARD_TYPES);

const nameSchema = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(255, "Name must be at most 255 characters");

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Email is required")
  .max(255, "Email must be at most 255 characters")
  .email("Invalid email address");

// 72 bytes is the bcrypt input limit; longer passwords are silently truncated.
const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password must be at most 72 characters");

export const signupSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const signinSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").max(72),
});
export type SigninInput = z.infer<typeof signinSchema>;

export const updateProfileSchema = z.object({ name: nameSchema });
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, "Invalid reset token")
    .max(256, "Invalid reset token"),
  password: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z
    .string()
    .trim()
    .min(20, "Invalid verification token")
    .max(256, "Invalid verification token"),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(72).optional(),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const updatePreferencesSchema = z.object({
  dailyGoal: z.coerce.number().int().min(1).max(500).optional(),
  emailRemindersEnabled: z.boolean().optional(),
  reminderHour: z.coerce.number().int().min(0).max(23).optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
});
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;

export const onboardingCompleteSchema = z.object({
  skipped: z.boolean().optional().default(false),
  dailyGoal: z.coerce.number().int().min(1).max(500).optional().default(20),
  track: deckTypeSchema.optional().default("language"),
  topic: z.string().trim().max(255).optional().default(""),
  sourceLang: z.string().trim().max(16).nullable().optional(),
  targetLang: z.string().trim().max(16).nullable().optional(),
  level: z.string().trim().max(32).nullable().optional(),
  useAi: z.boolean().optional().default(false),
});
export type OnboardingCompleteInput = z.infer<typeof onboardingCompleteSchema>;

export const createDeckSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Deck name is required")
    .max(255, "Deck name must be at most 255 characters"),
  topic: z.string().trim().max(255).optional().default(""),
  description: z.string().trim().max(2000).optional().default(""),
  color: z.string().trim().max(50).optional(),
  deckType: deckTypeSchema.optional(),
  sourceLang: z.string().trim().max(16).nullable().optional(),
  targetLang: z.string().trim().max(16).nullable().optional(),
  level: z.string().trim().max(32).nullable().optional(),
  tags: z
    .union([z.array(z.string().trim().max(30)).max(10), z.string().max(400)])
    .optional(),
  isPublic: z.boolean().optional(),
});
export type CreateDeckInput = z.infer<typeof createDeckSchema>;

export const updateDeckSchema = createDeckSchema;
export type UpdateDeckInput = z.infer<typeof updateDeckSchema>;

export const createCardSchema = z.object({
  deckId: z.coerce.number().int().positive("Deck id must be a positive integer"),
  front: z
    .string()
    .trim()
    .min(1, "Front is required")
    .max(500, "Front must be at most 500 characters"),
  back: z
    .string()
    .trim()
    .min(1, "Back is required")
    .max(2000, "Back must be at most 2000 characters"),
  difficulty: difficultySchema.optional().default("medium"),
  cardType: cardTypeSchema.optional(),
  hint: z.string().trim().max(1000).nullable().optional(),
  explanation: z.string().trim().max(4000).nullable().optional(),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  audioUrl: z.string().trim().max(1000).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type CreateCardInput = z.infer<typeof createCardSchema>;

export const updateCardSchema = z.object({
  front: z.string().trim().min(1, "Front is required").max(500),
  back: z.string().trim().min(1, "Back is required").max(2000),
  difficulty: difficultySchema.optional().default("medium"),
  cardType: cardTypeSchema.optional(),
  hint: z.string().trim().max(1000).nullable().optional(),
  explanation: z.string().trim().max(4000).nullable().optional(),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  audioUrl: z.string().trim().max(1000).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type UpdateCardInput = z.infer<typeof updateCardSchema>;

export const reviewCardSchema = z
  .object({
    rating: reviewRatingSchema.optional(),
    difficulty: difficultySchema.optional(),
    responseTimeMs: z.coerce.number().int().min(0).max(600_000).optional(),
  })
  .refine((val) => val.rating !== undefined || val.difficulty !== undefined, {
    message: "Either rating or difficulty is required",
  });
export type ReviewCardInput = z.infer<typeof reviewCardSchema>;

export const createSessionSchema = z
  .object({
    deckId: z.coerce.number().int().positive(),
    correctAnswers: z.coerce.number().int().min(0),
    totalCards: z.coerce.number().int().positive(),
  })
  .refine((value) => value.correctAnswers <= value.totalCards, {
    message: "correctAnswers cannot exceed totalCards",
    path: ["correctAnswers"],
  });
export type CreateSessionInput = z.infer<typeof createSessionSchema>;

export const aiGenerateSchema = z.object({
  deckId: z.coerce.number().int().positive(),
  topic: z
    .string()
    .trim()
    .min(1, "Topic is required")
    .max(500, "Topic must be at most 500 characters"),
  count: z.coerce.number().int().min(1).max(15).optional(),
});
export type AiGenerateInput = z.infer<typeof aiGenerateSchema>;

export const AI_EXPLAIN_STYLES = [
  "eli5",
  "examples",
  "compare",
  "mnemonic",
] as const;
export const aiExplainStyleSchema = z.enum(AI_EXPLAIN_STYLES);
export type AiExplainStyleInput = z.infer<typeof aiExplainStyleSchema>;

export const AI_COACH_MODES = ["sentence", "feynman"] as const;
export const aiCoachModeSchema = z.enum(AI_COACH_MODES);
export type AiCoachModeInput = z.infer<typeof aiCoachModeSchema>;

export const draftCardInputSchema = z.object({
  front: z
    .string()
    .trim()
    .min(1, "Front is required")
    .max(500, "Front must be at most 500 characters"),
  back: z
    .string()
    .trim()
    .min(1, "Back is required")
    .max(2000, "Back must be at most 2000 characters"),
  difficulty: difficultySchema.optional().default("medium"),
  cardType: cardTypeSchema.optional(),
  hint: z.string().trim().max(1000).nullable().optional(),
  explanation: z.string().trim().max(4000).nullable().optional(),
  imageUrl: z.string().trim().max(1000).nullable().optional(),
  audioUrl: z.string().trim().max(1000).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type DraftCardInput = z.infer<typeof draftCardInputSchema>;

export const bulkCreateCardsSchema = z.object({
  deckId: z.coerce.number().int().positive("Deck id must be a positive integer"),
  cards: z
    .array(draftCardInputSchema)
    .min(1, "At least one card is required")
    .max(25, "At most 25 cards can be created at once"),
});
export type BulkCreateCardsInput = z.infer<typeof bulkCreateCardsSchema>;

export const importCommitSchema = z
  .object({
    deckId: z.coerce.number().int().positive().optional(),
    newDeck: createDeckSchema.optional(),
    cards: z
      .array(draftCardInputSchema)
      .min(1, "At least one card is required")
      .max(500, "At most 500 cards can be imported at once"),
  })
  .refine((val) => val.deckId !== undefined || val.newDeck !== undefined, {
    message: "Provide either deckId or newDeck",
  });
export type ImportCommitInput = z.infer<typeof importCommitSchema>;

export const aiPreviewSchema = z
  .object({
    deckId: z.coerce.number().int().positive("Deck id must be a positive integer"),
    mode: z.enum(["topic", "text"]),
    topic: z.string().trim().max(500).optional(),
    sourceText: z.string().trim().max(20000).optional(),
    count: z.coerce.number().int().min(1).max(15).optional().default(5),
  })
  .refine(
    (val) =>
      val.mode === "topic"
        ? (val.topic?.trim().length ?? 0) >= 2
        : (val.sourceText?.trim().length ?? 0) >= 20,
    {
      message:
        "Provide a topic (at least 2 chars) or source text (at least 20 chars)",
    },
  );
export type AiPreviewInput = z.infer<typeof aiPreviewSchema>;

export const aiExplainCardSchema = z.object({
  cardId: z.coerce.number().int().positive("Card id must be a positive integer"),
  style: aiExplainStyleSchema,
});
export type AiExplainCardInput = z.infer<typeof aiExplainCardSchema>;

export const aiCoachEvaluateSchema = z.object({
  cardId: z.coerce.number().int().positive("Card id must be a positive integer"),
  mode: aiCoachModeSchema,
  userResponse: z
    .string()
    .trim()
    .min(3, "Response must be at least 3 characters")
    .max(2000, "Response must be at most 2000 characters"),
});
export type AiCoachEvaluateInput = z.infer<typeof aiCoachEvaluateSchema>;

export const aiRoleplayMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z
    .string()
    .trim()
    .min(1, "Message content is required")
    .max(1500, "Message must be at most 1500 characters"),
});

export const aiRoleplaySchema = z.object({
  deckId: z.coerce.number().int().positive("Deck id must be a positive integer"),
  scenario: z.string().trim().max(300).optional(),
  messages: z.array(aiRoleplayMessageSchema).max(20).optional().default([]),
});
export type AiRoleplayInput = z.infer<typeof aiRoleplaySchema>;

export const aiLearningPathSchema = z.object({
  goal: z
    .string()
    .trim()
    .min(3, "Goal must be at least 3 characters")
    .max(300, "Goal must be at most 300 characters"),
  track: deckTypeSchema,
  sourceLang: z.string().trim().max(16).nullable().optional(),
  targetLang: z.string().trim().max(16).nullable().optional(),
  level: z.string().trim().max(32).nullable().optional(),
  moduleCount: z.coerce.number().int().min(2).max(6).optional().default(4),
});
export type AiLearningPathInput = z.infer<typeof aiLearningPathSchema>;

export const learningPathModuleCardSchema = z.object({
  front: z.string().trim().min(1).max(500),
  back: z.string().trim().min(1).max(2000),
  phonetic: z.string().trim().max(120).optional(),
  partOfSpeech: z.string().trim().max(40).optional(),
  exampleSentence: z.string().trim().max(500).optional(),
  exampleTranslation: z.string().trim().max(500).optional(),
  hint: z.string().trim().max(1000).optional(),
  explanation: z.string().trim().max(4000).optional(),
});

export const applyLearningPathSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(255),
  goal: z.string().trim().min(1, "Goal is required").max(500),
  track: deckTypeSchema,
  sourceLang: z.string().trim().max(16).nullable().optional(),
  targetLang: z.string().trim().max(16).nullable().optional(),
  level: z.string().trim().max(32).nullable().optional(),
  overview: z.string().trim().max(2000).optional().default(""),
  modules: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
        topic: z.string().trim().min(1).max(255),
        description: z.string().trim().max(1000).optional().default(""),
        objectives: z.array(z.string().trim().max(250)).max(6).optional().default([]),
        cards: z.array(learningPathModuleCardSchema).max(15).optional().default([]),
      }),
    )
    .min(1, "At least one module is required")
    .max(6),
});
export type ApplyLearningPathInput = z.infer<typeof applyLearningPathSchema>;

export const idParamSchema = z.object({
  id: z.coerce.number().int().positive("Id must be a positive integer"),
});
export type IdParam = z.infer<typeof idParamSchema>;

export const deckIdParamSchema = z.object({
  deckId: z.coerce.number().int().positive("Deck id must be a positive integer"),
});
export type DeckIdParam = z.infer<typeof deckIdParamSchema>;

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional().default(50),
  offset: z.coerce.number().int().min(0).optional().default(0),
});
export type PaginationInput = z.infer<typeof paginationSchema>;
