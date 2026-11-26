/**
 * @type {import('node-pg-migrate').ColumnDefinitions | undefined}
 */
export const shorthands = undefined;

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const up = (pgm) => {
  // Extend cards with proper SRS tracking fields
  pgm.addColumns('cards', {
    interval_days: { type: 'double precision', notNull: true, default: 0 },
    lapses: { type: 'int', notNull: true, default: 0 },
    state: {
      type: 'text',
      notNull: true,
      default: 'new',
      check: "state IN ('new', 'learning', 'review', 'relearning')",
    },
    last_reviewed_at: { type: 'timestamp', default: null },
  });

  // Create review_logs table for accurate retention, analytics, and daily review counts
  pgm.createTable('review_logs', {
    id: { type: 'serial', primaryKey: true },
    user_id: {
      type: 'int',
      notNull: true,
      references: 'users(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    card_id: {
      type: 'int',
      notNull: true,
      references: 'cards(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    deck_id: {
      type: 'int',
      notNull: true,
      references: 'decks(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    rating: {
      type: 'text',
      notNull: true,
      check: "rating IN ('again', 'hard', 'good', 'easy')",
    },
    interval_days: { type: 'double precision', notNull: true, default: 0 },
    ease_factor: { type: 'decimal(4,2)', notNull: true, default: 2.5 },
    response_time_ms: { type: 'int', default: null },
    reviewed_at: {
      type: 'timestamp',
      notNull: true,
      default: pgm.func('CURRENT_TIMESTAMP'),
    },
  });

  pgm.createIndex('review_logs', ['user_id', 'reviewed_at'], {
    name: 'idx_review_logs_user_reviewed_at',
  });
  pgm.createIndex('review_logs', 'card_id', {
    name: 'idx_review_logs_card_id',
  });
  pgm.createIndex('review_logs', 'deck_id', {
    name: 'idx_review_logs_deck_id',
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable('review_logs');
  pgm.dropColumns('cards', [
    'interval_days',
    'lapses',
    'state',
    'last_reviewed_at',
  ]);
};
