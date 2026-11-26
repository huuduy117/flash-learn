import { Response } from "express";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { AuthRequest } from "../middleware/auth";
import {
  getUserById,
  updateUserProfile,
  updateUserAvatar,
  deleteUserById,
} from "../db/queries";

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
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const user = await getUserById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    return res.json({
      user: {
        id: user.id,
        name: user.name || user.email.split("@")[0],
        email: user.email,
        avatar: user.avatar ?? null,
        streak: user.streak ?? 0,
      },
    });
  } catch (error) {
    console.error("getMe error:", error);
    return res.status(500).json({ message: "Failed to fetch profile" });
  }
};

// PUT /api/users/me  — body: { name: string }
export const updateMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const { name } = req.body;
    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return res.status(400).json({ message: "Name cannot be empty" });
    }

    const updated = await updateUserProfile(userId, name.trim());
    if (!updated) return res.status(404).json({ message: "User not found" });

    return res.json({
      message: "Profile updated successfully",
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar ?? null,
        streak: updated.streak ?? 0,
      },
    });
  } catch (error) {
    console.error("updateMe error:", error);
    return res.status(500).json({ message: "Failed to update profile" });
  }
};

// POST /api/users/avatar  — multipart/form-data, field: "avatar"
export const uploadAvatar = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) return res.status(400).json({ message: "No file uploaded" });

    // Validate file type
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.mimetype)) {
      return res
        .status(400)
        .json({ message: "Only JPEG, PNG, WebP, and GIF images are allowed" });
    }

    // Max 5 MB
    if (file.size > 5 * 1024 * 1024) {
      return res.status(400).json({ message: "File must be smaller than 5 MB" });
    }

    const ext = file.originalname.split(".").pop() ?? "jpg";
    const storagePath = `${userId}/avatar_${Date.now()}.${ext}`;

    // Upload to Supabase Storage
    let supabase;
    try {
      supabase = getSupabaseClient();
    } catch (e: any) {
      console.error("Supabase config error:", e.message);
      return res.status(500).json({ message: "Avatar upload is not configured" });
    }

    const { error: uploadError } = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: true,
      });

    if (uploadError) {
      console.error("Supabase upload error:", uploadError);
      return res.status(500).json({ message: "Failed to upload avatar" });
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from(AVATAR_BUCKET)
      .getPublicUrl(storagePath);

    const avatarUrl = urlData.publicUrl;

    // Persist URL to DB
    const updated = await updateUserAvatar(userId, avatarUrl);
    if (!updated) return res.status(404).json({ message: "User not found" });

    return res.json({
      message: "Avatar uploaded successfully",
      user: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        avatar: updated.avatar,
        streak: updated.streak ?? 0,
      },
    });
  } catch (error) {
    console.error("uploadAvatar error:", error);
    return res.status(500).json({ message: "Failed to upload avatar" });
  }
};

// DELETE /api/users/me
export const deleteMe = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });

    const deleted = await deleteUserById(userId);
    if (!deleted) return res.status(404).json({ message: "User not found" });

    return res.json({ message: "Account deleted successfully" });
  } catch (error) {
    console.error("deleteMe error:", error);
    return res.status(500).json({ message: "Failed to delete account" });
  }
};
