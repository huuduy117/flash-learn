import crypto from "node:crypto";
import { db } from "./index";
import { logger } from "../logger";

export type VerificationTokenType = "verify_email" | "reset_password";

export const createVerificationTokenValue = (): string =>
  crypto.randomBytes(32).toString("base64url");

export const hashVerificationToken = (token: string): string =>
  crypto.createHash("sha256").update(token).digest("hex");

/**
 * Issues a single-use verification or password-reset token for a user,
 * invalidating any previous unused tokens of the same type.
 */
export const issueVerificationToken = async (
  userId: number,
  type: VerificationTokenType,
  ttlMs: number,
): Promise<string> => {
  const rawToken = createVerificationTokenValue();
  const tokenHash = hashVerificationToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlMs);

  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE verification_tokens
          SET used_at = CURRENT_TIMESTAMP
        WHERE user_id = $1 AND type = $2 AND used_at IS NULL`,
      [userId, type],
    );
    await client.query(
      `INSERT INTO verification_tokens (user_id, token_hash, type, expires_at)
       VALUES ($1, $2, $3, $4)`,
      [userId, tokenHash, type, expiresAt],
    );
    await client.query("COMMIT");
    return rawToken;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    logger.error({ err: error, userId, type }, "issue_verification_token_failed");
    throw error;
  } finally {
    client.release();
  }
};

export type ConsumeTokenResult =
  | { status: "valid"; userId: number }
  | { status: "invalid" }
  | { status: "expired" }
  | { status: "used" };

interface VerificationTokenRow {
  id: number;
  user_id: number;
  type: VerificationTokenType;
  expires_at: Date;
  used_at: Date | null;
}

/**
 * Atomically verifies and consumes a single-use verification/reset token.
 */
export const consumeVerificationToken = async (
  rawToken: string,
  expectedType: VerificationTokenType,
): Promise<ConsumeTokenResult> => {
  const tokenHash = hashVerificationToken(rawToken);
  const client = await db.connect();

  try {
    await client.query("BEGIN");
    const { rows } = await client.query<VerificationTokenRow>(
      `SELECT id, user_id, type, expires_at, used_at
         FROM verification_tokens
        WHERE token_hash = $1
        FOR UPDATE`,
      [tokenHash],
    );

    const row = rows[0];
    if (!row || row.type !== expectedType) {
      await client.query("ROLLBACK");
      return { status: "invalid" };
    }

    if (row.used_at) {
      await client.query("ROLLBACK");
      return { status: "used" };
    }

    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return { status: "expired" };
    }

    await client.query(
      `UPDATE verification_tokens
          SET used_at = CURRENT_TIMESTAMP
        WHERE id = $1`,
      [row.id],
    );

    await client.query("COMMIT");
    return { status: "valid", userId: row.user_id };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    logger.error({ err: error, expectedType }, "consume_verification_token_failed");
    throw error;
  } finally {
    client.release();
  }
};

/** Housekeeping: remove verification/reset tokens expired more than 7 days ago. */
export const deleteStaleVerificationTokens = async (): Promise<number> => {
  const { rowCount } = await db.query(
    `DELETE FROM verification_tokens
      WHERE expires_at < CURRENT_TIMESTAMP - INTERVAL '7 days'`,
  );
  return rowCount ?? 0;
};
