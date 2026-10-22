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
  // Create users table
  pgm.createTable('users', {
    id: { type: 'serial', primaryKey: true },
    name: { type: 'varchar(255)', notNull: true },
    email: { type: 'varchar(255)', notNull: true, unique: true },
    password_hash: { type: 'varchar(255)', notNull: true },
    avatar: { type: 'varchar(255)', default: null },
    streak: { type: 'int', notNull: true, default: 0 },
    last_study_date: { type: 'date', default: null },
    created_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
  });

  // Create decks table
  pgm.createTable('decks', {
    id: { type: 'serial', primaryKey: true },
    user_id: { type: 'int', notNull: true },
    name: { type: 'varchar(255)', notNull: true },
    topic: { type: 'varchar(255)', default: null },
    description: { type: 'text', default: null },
    color: { type: 'varchar(50)', default: null },
    created_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
    updated_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
  });

  // Add foreign key for decks
  pgm.addConstraint('decks', 'fk_decks_user', {
    foreignKeys: {
      columns: 'user_id',
      references: 'users(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
  });

  // Create cards table
  pgm.createTable('cards', {
    id: { type: 'serial', primaryKey: true },
    deck_id: { type: 'int', notNull: true },
    front: { type: 'text', notNull: true },
    back: { type: 'text', notNull: true },
    difficulty: {
      type: 'text',
      notNull: true,
      default: 'medium',
      check: "difficulty IN ('easy', 'medium', 'hard')",
    },
    repetitions: { type: 'int', notNull: true, default: 0 },
    ease_factor: { type: 'decimal(3,2)', notNull: true, default: 2.5 },
    next_review: { type: 'timestamp', default: null },
    created_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
    updated_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
  });

  // Add foreign key for cards
  pgm.addConstraint('cards', 'fk_cards_deck', {
    foreignKeys: {
      columns: 'deck_id',
      references: 'decks(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
  });

  // Create study_sessions table
  pgm.createTable('study_sessions', {
    id: { type: 'serial', primaryKey: true },
    user_id: { type: 'int', notNull: true },
    deck_id: { type: 'int', notNull: true },
    correct_answers: { type: 'int', notNull: true, default: 0 },
    total_cards: { type: 'int', notNull: true, default: 0 },
    created_at: { type: 'timestamp', default: pgm.func('CURRENT_TIMESTAMP') },
  });

  // Add foreign keys for study_sessions
  pgm.addConstraint('study_sessions', 'fk_sessions_user', {
    foreignKeys: {
      columns: 'user_id',
      references: 'users(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
  });

  pgm.addConstraint('study_sessions', 'fk_sessions_deck', {
    foreignKeys: {
      columns: 'deck_id',
      references: 'decks(id)',
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
  });

  // Create indexes
  pgm.createIndex('decks', 'user_id', { name: 'idx_decks_user_id' });
  pgm.createIndex('cards', 'deck_id', { name: 'idx_cards_deck_id' });
  pgm.createIndex('cards', 'next_review', { name: 'idx_cards_next_review' });
  pgm.createIndex('study_sessions', ['user_id', 'deck_id'], { name: 'idx_study_sessions_user_deck' });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropTable('study_sessions');
  pgm.dropTable('cards');
  pgm.dropTable('decks');
  pgm.dropTable('users');
};