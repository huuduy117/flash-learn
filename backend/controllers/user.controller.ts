import { Response } from "express";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { AuthRequest } from "../middleware/auth";
import {
  getUserById,
  updateUserProfile,
  updateUserAvatar,
  deleteUserById,
} from "../db/queries";
import { clearAuthCookies } from "../auth/cookies";
import { logger } from "../logger";
import type { UpdateProfileInput } from "../shared/schemas";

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

const mapUser = (user: any) => ({
  id: user.id,
  name: user.name || user.email.split("@")[0],
  email: user.email,
  avatar: user.avatar ?? null,
  streak: user.streak ?? 0,
  emailVerified: Boolean(user.email_verified_at),
  role: user.role ?? "user",
  hasPassword:
    typeof user.has_password === "boolean"
      ? user.has_password
      : Boolean(user.password_hash),
});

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

    return res.json({ user: mapUser(user) });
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
      user: mapUser(updated),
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
      user: mapUser(updated),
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
