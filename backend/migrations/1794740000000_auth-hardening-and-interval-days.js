/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * Auth hardening + exact SM-2:
 *  - refresh_tokens: rotating opaque refresh tokens (hashed at rest)
 *  - cards.interval_days: previous interval so SM-2 can compute
 *    interval = previousInterval * easeFactor instead of guessing it.
 *
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.addColumns("cards", {
    interval_days: { type: "int", notNull: true, default: 0 },
  });

  pgm.createTable("refresh_tokens", {
    id: { type: "serial", primaryKey: true },
    user_id: {
      type: "int",
      notNull: true,
      references: "users",
      onDelete: "CASCADE",
    },
    token_hash: { type: "text", notNull: true, unique: true },
    family_id: { type: "uuid", notNull: true },
    expires_at: { type: "timestamp", notNull: true },
    revoked_at: { type: "timestamp", default: null },
    replaced_by_hash: { type: "text", default: null },
    user_agent: { type: "text", default: null },
    ip: { type: "text", default: null },
    created_at: {
      type: "timestamp",
      notNull: true,
      default: pgm.func("CURRENT_TIMESTAMP"),
    },
  });

  pgm.createIndex("refresh_tokens", "user_id", {
    name: "idx_refresh_tokens_user_id",
  });
  pgm.createIndex("refresh_tokens", "family_id", {
    name: "idx_refresh_tokens_family_id",
  });
  pgm.createIndex("refresh_tokens", "expires_at", {
    name: "idx_refresh_tokens_expires_at",
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.dropTable("refresh_tokens");
  pgm.dropColumn("cards", "interval_days");
};
