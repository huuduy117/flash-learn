import { Response } from "express";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { AuthRequest } from "../middleware/auth";
import {
  createCardsBulk,
  createDeck,
  getFullUserExport,
  getUserById,
  logAiUsage,
  markOnboardingCompleted,
  updateUserProfile,
  updateUserPreferences,
  updateUserAvatar,
  deleteUserById,
} from "../db/queries";
import { clearAuthCookies } from "../auth/cookies";
import { toPublicUser } from "../auth/public-user";
import { logger } from "../logger";
import { isValidTimezone } from "../services/reminder.service";
import { getStarterDeckTemplate } from "../services/starter-decks";
import { callOpenRouterJson } from "../services/ai/openrouter.client";
import { buildTopicCardsPrompt, parseCardsArray } from "../services/ai/prompts";
import { normalizeCardMetadata } from "../services/content.service";
import type {
  OnboardingCompleteInput,
  UpdatePreferencesInput,
  UpdateProfileInput,
} from "../shared/schemas";

// ─── Supabase Storage client (server-side, service role) ─────────────────────
// Lazy singleton: creating at module scope would crash the whole server on
// boot if storage env vars are missing (storage is only needed for uploads).
let _supabase: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (_supabase) return _supabase;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase storage is not configured: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set",
    );
  }
  _supabase = createClient(url, key);
  return _supabase;
}

const AVATAR_BUCKET = "avatars";

// GET /api/users/me
export const getMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const user = await getUserById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    return res.json({ user: toPublicUser(user) });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "get_me_failed");
    return res
      .status(500)
      .json({ message: "Failed to fetch profile", code: "GET_PROFILE_FAILED" });
  }
};

// PUT /api/users/me  — body: { name: string }
export const updateMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const { name } = req.body as UpdateProfileInput;

    const updated = await updateUserProfile(userId, name);
    if (!updated) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    return res.json({
      message: "Profile updated successfully",
      user: toPublicUser(updated),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "update_me_failed");
    return res.status(500).json({
      message: "Failed to update profile",
      code: "UPDATE_PROFILE_FAILED",
    });
  }
};

// POST /api/users/avatar  — multipart/form-data, field: "avatar"
export const uploadAvatar = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) {
      return res
        .status(400)
        .json({ message: "No file uploaded", code: "NO_FILE" });
    }

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({
        message: "Only JPEG, PNG, WebP, and GIF images are allowed",
        code: "INVALID_FILE_TYPE",
      });
    }

    if (file.size > 5 * 1024 * 1024) {
      return res.status(400).json({
        message: "File must be smaller than 5 MB",
        code: "FILE_TOO_LARGE",
      });
    }

    const ext = file.originalname.split(".").pop() ?? "jpg";
    const storagePath = `${userId}/avatar_${Date.now()}.${ext}`;

    let supabase: SupabaseClient;
    try {
      supabase = getSupabaseClient();
    } catch (error: any) {
      logger.error({ err: error }, "supabase_not_configured");
      return res.status(500).json({
        message: "Avatar upload is not configured",
        code: "STORAGE_NOT_CONFIGURED",
      });
    }

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (uploadError) {
      logger.error({ err: uploadError, userId }, "supabase_upload_failed");
      return res
        .status(500)
        .json({ message: "Failed to upload avatar", code: "UPLOAD_FAILED" });
    }

    const { data: urlData } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(storagePath);

    const updated = await updateUserAvatar(userId, urlData.publicUrl);
    if (!updated) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    logger.info({ userId }, "avatar_uploaded");

    return res.json({
      message: "Avatar uploaded successfully",
      user: toPublicUser(updated),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "upload_avatar_failed");
    return res
      .status(500)
      .json({ message: "Failed to upload avatar", code: "UPLOAD_AVATAR_FAILED" });
  }
};

// DELETE /api/users/me
export const deleteMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const deleted = await deleteUserById(userId);
    if (!deleted) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    clearAuthCookies(res);
    logger.info({ userId }, "account_deleted");

    return res.json({ message: "Account deleted successfully" });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "delete_me_failed");
    return res
      .status(500)
      .json({ message: "Failed to delete account", code: "DELETE_ACCOUNT_FAILED" });
  }
};

// PUT /api/users/preferences
export const updatePreferences = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const prefs = req.body as UpdatePreferencesInput;
    if (prefs.timezone && !isValidTimezone(prefs.timezone)) {
      return res.status(400).json({
        message: "Invalid IANA timezone identifier",
        code: "INVALID_TIMEZONE",
      });
    }

    const updated = await updateUserPreferences(userId, prefs);
    if (!updated) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    return res.json({
      message: "Preferences updated",
      user: toPublicUser(updated),
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "update_preferences_failed");
    return res.status(500).json({
      message: "Failed to update preferences",
      code: "UPDATE_PREFERENCES_FAILED",
    });
  }
};

// POST /api/users/onboarding
export const completeOnboarding = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const existingUser = await getUserById(userId);
    if (!existingUser) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    const body = req.body as OnboardingCompleteInput;
    if (body.useAi && existingUser.onboarding_completed_at) {
      return res.status(409).json({
        message: "Onboarding already completed; use deck AI generator instead.",
        code: "ONBOARDING_ALREADY_COMPLETED",
      });
    }

    const updatedUser = await markOnboardingCompleted(userId, body.dailyGoal);
    if (!updatedUser) {
      return res
        .status(404)
        .json({ message: "User not found", code: "USER_NOT_FOUND" });
    }

    if (body.skipped) {
      return res.json({
        message: "Onboarding completed",
        user: toPublicUser(updatedUser),
        deckId: null,
      });
    }

    const template = getStarterDeckTemplate({
      track: body.track,
      topic: body.topic,
      sourceLang: body.sourceLang,
      targetLang: body.targetLang,
      level: body.level,
    });

    let starterCards = template.cards;
    let source = "template";

    if (body.useAi && process.env.OPENROUTER_API_KEY && body.topic?.trim()) {
      try {
        const prompt = buildTopicCardsPrompt(body.topic.trim(), 10, {
          deckType: template.deckType,
          sourceLang: template.sourceLang,
          targetLang: template.targetLang,
          level: template.level,
        });

        const aiResult = await callOpenRouterJson({
          prompt,
          maxTokens: 2500,
          requestId: (req as any).id,
          parse: parseCardsArray,
        });

        await logAiUsage({
          userId,
          action: "onboarding_starter",
          model: aiResult.model,
          promptTokens: aiResult.promptTokens,
          completionTokens: aiResult.completionTokens,
          durationMs: aiResult.durationMs,
        });

        if (aiResult.data.length > 0) {
          const defaultCardType =
            template.deckType === "language" ? "vocabulary" : "concept";
          starterCards = aiResult.data.map((c) => ({
            front: c.question,
            back: c.answer,
            cardType: defaultCardType,
            difficulty: "medium",
            hint: c.hint ?? undefined,
            explanation: c.explanation ?? undefined,
            metadata: normalizeCardMetadata({
              ...(c.phonetic ? { phonetic: c.phonetic } : {}),
              ...(c.partOfSpeech ? { partOfSpeech: c.partOfSpeech } : {}),
              ...(c.exampleSentence
                ? {
                    examples: [
                      c.exampleTranslation
                        ? {
                            sentence: c.exampleSentence,
                            translation: c.exampleTranslation,
                          }
                        : { sentence: c.exampleSentence },
                    ],
                  }
                : {}),
            }),
          }));
          source = "ai";
        }
      } catch (aiErr) {
        logger.warn(
          { err: aiErr, userId },
          "onboarding_ai_fallback_to_starter_template",
        );
      }
    }

    const createdDeck = await createDeck(
      userId,
      template.name,
      template.topic,
      template.description,
      undefined,
      {
        deckType: template.deckType,
        sourceLang: template.sourceLang,
        targetLang: template.targetLang,
        level: template.level,
        tags: template.tags,
      },
    );

    const createdCards = await createCardsBulk(
      createdDeck.insertId,
      starterCards.map((card) => ({
        front: card.front,
        back: card.back,
        difficulty: card.difficulty ?? "medium",
        extras: {
          cardType: card.cardType ?? "basic",
          hint: card.hint ?? null,
          explanation: card.explanation ?? null,
          metadata: card.metadata ?? {},
        },
      })),
    );

    logger.info(
      {
        userId,
        deckId: createdDeck.insertId,
        cardCount: createdCards.length,
        source,
      },
      "onboarding_completed",
    );

    return res.status(201).json({
      message: "Starter deck created",
      user: toPublicUser(updatedUser),
      deckId: createdDeck.insertId,
      cardCount: createdCards.length,
      source,
    });
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "onboarding_failed");
    return res.status(500).json({
      message: "Failed to complete onboarding",
      code: "ONBOARDING_FAILED",
    });
  }
};

// GET /api/users/me/export
export const exportMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized", code: "NO_TOKEN" });
    }

    const payload = await getFullUserExport(userId);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="flashlearn-export.json"',
    );
    return res.send(JSON.stringify(payload, null, 2));
  } catch (error) {
    logger.error({ err: error, userId: req.userId }, "export_me_failed");
    return res.status(500).json({
      message: "Failed to export account data",
      code: "EXPORT_FAILED",
    });
  }
};
