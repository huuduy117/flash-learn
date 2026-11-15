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

export const createDeckSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Deck name is required")
    .max(255, "Deck name must be at most 255 characters"),
  topic: z.string().trim().max(255).optional().default(""),
  description: z.string().trim().max(2000).optional().default(""),
  color: z.string().trim().max(50).optional(),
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
});
export type CreateCardInput = z.infer<typeof createCardSchema>;

export const updateCardSchema = z.object({
  front: z.string().trim().min(1, "Front is required").max(500),
  back: z.string().trim().min(1, "Back is required").max(2000),
  difficulty: difficultySchema.optional().default("medium"),
});
export type UpdateCardInput = z.infer<typeof updateCardSchema>;

export const reviewCardSchema = z.object({ difficulty: difficultySchema });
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
