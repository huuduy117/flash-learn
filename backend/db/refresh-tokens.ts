import { db } from "./index";
import { logger } from "../logger";

export interface RefreshTokenRow {
  id: number;
  user_id: number;
  token_hash: string;
  family_id: string;
  expires_at: Date;
  revoked_at: Date | null;
  replaced_by_hash: string | null;
  user_agent: string | null;
  ip: string | null;
  created_at: Date;
}

interface CreateRefreshTokenInput {
  userId: number;
  tokenHash: string;
  familyId: string;
  expiresAt: Date;
  userAgent?: string | null;
  ip?: string | null;
}

export const createRefreshToken = async (
  input: CreateRefreshTokenInput,
): Promise<void> => {
  try {
    await db.query(
      `INSERT INTO refresh_tokens
         (user_id, token_hash, family_id, expires_at, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        input.userId,
        input.tokenHash,
        input.familyId,
        input.expiresAt,
        input.userAgent ?? null,
        input.ip ?? null,
      ],
    );
  } catch (error) {
    logger.error({ err: error }, "refresh_token_insert_failed");
    throw error;
  }
};

export type RotateResult =
  | { status: "rotated"; userId: number; familyId: string }
  | { status: "not_found" }
  | { status: "expired"; userId: number }
  | { status: "reuse"; userId: number; familyId: string };

/**
 * Atomically consumes `oldHash` and inserts the replacement token.
 *
 * Rotation + reuse detection:
 *  - unknown hash            -> not_found
 *  - revoked token replayed  -> reuse (whole family revoked)
 *  - expired token           -> expired
 *  - valid token             -> rotated (old row marked revoked)
 */
export const rotateRefreshToken = async (
  oldHash: string,
  replacement: {
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ip?: string | null;
  },
): Promise<RotateResult> => {
  const client = await db.connect();
  try {
    await client.query("BEGIN");

    const { rows } = await client.query<RefreshTokenRow>(
      "SELECT * FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE",
      [oldHash],
    );
    const existing = rows[0];

    if (!existing) {
      await client.query("ROLLBACK");
      return { status: "not_found" };
    }

    if (existing.revoked_at) {
      // Token replay: assume theft and kill every active token in the family.
      await client.query(
        `UPDATE refresh_tokens
            SET revoked_at = CURRENT_TIMESTAMP
          WHERE family_id = $1 AND revoked_at IS NULL`,
        [existing.family_id],
      );
      await client.query("COMMIT");
      logger.warn(
        { userId: existing.user_id, familyId: existing.family_id },
        "refresh_token_reuse_detected",
      );
      return {
        status: "reuse",
        userId: existing.user_id,
        familyId: existing.family_id,
      };
    }

    if (new Date(existing.expires_at).getTime() <= Date.now()) {
      await client.query("COMMIT");
      return { status: "expired", userId: existing.user_id };
    }

    await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = CURRENT_TIMESTAMP, replaced_by_hash = $2
        WHERE id = $1`,
      [existing.id, replacement.tokenHash],
    );

    await client.query(
      `INSERT INTO refresh_tokens
         (user_id, token_hash, family_id, expires_at, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        existing.user_id,
        replacement.tokenHash,
        existing.family_id,
        replacement.expiresAt,
        replacement.userAgent ?? existing.user_agent,
        replacement.ip ?? existing.ip,
      ],
    );

    await client.query("COMMIT");
    return {
      status: "rotated",
      userId: existing.user_id,
      familyId: existing.family_id,
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    logger.error({ err: error }, "refresh_token_rotation_failed");
    throw error;
  } finally {
    client.release();
  }
};

export const revokeRefreshToken = async (tokenHash: string): Promise<void> => {
  try {
    await db.query(
      `UPDATE refresh_tokens
          SET revoked_at = CURRENT_TIMESTAMP
        WHERE token_hash = $1 AND revoked_at IS NULL`,
      [tokenHash],
    );
  } catch (error) {
    logger.error({ err: error }, "refresh_token_revoke_failed");
    throw error;
  }
};

export const revokeAllUserTokens = async (userId: number): Promise<void> => {
  try {
    await db.query(
      `UPDATE refresh_tokens
          SET revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = $1 AND revoked_at IS NULL`,
      [userId],
    );
  } catch (error) {
    logger.error({ err: error }, "refresh_token_revoke_all_failed");
    throw error;
  }
};

/** Housekeeping: drop rows that expired more than 30 days ago. */
export const deleteStaleRefreshTokens = async (): Promise<number> => {
  const { rowCount } = await db.query(
    `DELETE FROM refresh_tokens
      WHERE expires_at < CURRENT_TIMESTAMP - INTERVAL '30 days'`,
  );
  return rowCount ?? 0;
};
