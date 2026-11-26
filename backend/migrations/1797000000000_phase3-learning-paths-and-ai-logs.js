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
  pgm.createTable(
    'learning_paths',
    {
      id: 'id',
      user_id: {
        type: 'integer',
        notNull: true,
        references: '"users"(id)',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      title: { type: 'varchar(255)', notNull: true },
      goal: { type: 'text', notNull: true },
      track: {
        type: 'text',
        notNull: true,
        default: 'knowledge',
        check: "track IN ('language', 'knowledge')",
      },
      source_lang: { type: 'varchar(16)', default: null },
      target_lang: { type: 'varchar(16)', default: null },
      level: { type: 'varchar(32)', default: null },
      overview: { type: 'text', default: null },
      modules: {
        type: 'jsonb',
        notNull: true,
        default: pgm.func("'[]'::jsonb"),
      },
      created_at: {
        type: 'timestamp',
        notNull: true,
        default: pgm.func('current_timestamp'),
      },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('learning_paths', ['user_id', 'created_at'], {
    name: 'idx_learning_paths_user_id',
    ifNotExists: true,
  });

  pgm.createTable(
    'ai_usage_logs',
    {
      id: 'id',
      user_id: {
        type: 'integer',
        notNull: true,
        references: '"users"(id)',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      action: { type: 'text', notNull: true },
      model: { type: 'varchar(120)', default: null },
      prompt_tokens: { type: 'integer', default: null },
      completion_tokens: { type: 'integer', default: null },
      duration_ms: { type: 'integer', default: null },
      created_at: {
        type: 'timestamp',
        notNull: true,
        default: pgm.func('current_timestamp'),
      },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('ai_usage_logs', ['user_id', 'created_at'], {
    name: 'idx_ai_usage_logs_user_created',
    ifNotExists: true,
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropIndex('ai_usage_logs', ['user_id', 'created_at'], {
    name: 'idx_ai_usage_logs_user_created',
    ifExists: true,
  });
  pgm.dropTable('ai_usage_logs', { ifExists: true });

  pgm.dropIndex('learning_paths', ['user_id', 'created_at'], {
    name: 'idx_learning_paths_user_id',
    ifExists: true,
  });
  pgm.dropTable('learning_paths', { ifExists: true });
};
