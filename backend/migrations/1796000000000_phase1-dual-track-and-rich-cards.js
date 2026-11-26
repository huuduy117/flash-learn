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
  // Extend decks with dual-track metadata (language vs knowledge)
  pgm.addColumns(
    'decks',
    {
      deck_type: {
        type: 'text',
        notNull: true,
        default: 'knowledge',
        check: "deck_type IN ('language', 'knowledge')",
      },
      source_lang: { type: 'varchar(16)', default: null },
      target_lang: { type: 'varchar(16)', default: null },
      level: { type: 'varchar(32)', default: null },
      tags: {
        type: 'text[]',
        notNull: true,
        default: pgm.func("'{}'::text[]"),
      },
      is_public: { type: 'boolean', notNull: true, default: false },
    },
    { ifNotExists: true },
  );

  // Extend cards with rich media, hints, explanations, and structured metadata
  pgm.addColumns(
    'cards',
    {
      card_type: {
        type: 'text',
        notNull: true,
        default: 'basic',
        check: "card_type IN ('basic', 'vocabulary', 'cloze', 'concept')",
      },
      hint: { type: 'text', default: null },
      explanation: { type: 'text', default: null },
      image_url: { type: 'text', default: null },
      audio_url: { type: 'text', default: null },
      metadata: {
        type: 'jsonb',
        notNull: true,
        default: pgm.func("'{}'::jsonb"),
      },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('decks', 'deck_type', {
    name: 'idx_decks_deck_type',
    ifNotExists: true,
  });
  pgm.createIndex('cards', 'card_type', {
    name: 'idx_cards_card_type',
    ifNotExists: true,
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropIndex('cards', 'card_type', {
    name: 'idx_cards_card_type',
    ifExists: true,
  });
  pgm.dropIndex('decks', 'deck_type', {
    name: 'idx_decks_deck_type',
    ifExists: true,
  });
  pgm.dropColumns(
    'cards',
    ['card_type', 'hint', 'explanation', 'image_url', 'audio_url', 'metadata'],
    { ifExists: true },
  );
  pgm.dropColumns(
    'decks',
    ['deck_type', 'source_lang', 'target_lang', 'level', 'tags', 'is_public'],
    { ifExists: true },
  );
};
