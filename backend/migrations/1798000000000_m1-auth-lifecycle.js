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
  pgm.addColumns(
    'users',
    {
      email_verified_at: { type: 'timestamp', default: null },
      role: {
        type: 'text',
        notNull: true,
        default: 'user',
        check: "role IN ('user', 'admin')",
      },
      onboarding_completed_at: { type: 'timestamp', default: null },
      locale: {
        type: 'varchar(8)',
        notNull: true,
        default: 'en',
      },
    },
    { ifNotExists: true },
  );

  // Allow OAuth-only users without a local password hash.
  pgm.alterColumn('users', 'password_hash', { notNull: false });

  pgm.createTable(
    'verification_tokens',
    {
      id: 'id',
      user_id: {
        type: 'integer',
        notNull: true,
        references: '"users"(id)',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      token_hash: { type: 'text', notNull: true, unique: true },
      type: {
        type: 'text',
        notNull: true,
        check: "type IN ('verify_email', 'reset_password')",
      },
      expires_at: { type: 'timestamp', notNull: true },
      used_at: { type: 'timestamp', default: null },
      created_at: {
        type: 'timestamp',
        notNull: true,
        default: pgm.func('current_timestamp'),
      },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('verification_tokens', ['user_id', 'type'], {
    name: 'idx_verification_tokens_user_type',
    ifNotExists: true,
  });
  pgm.createIndex('verification_tokens', ['expires_at'], {
    name: 'idx_verification_tokens_expires',
    ifNotExists: true,
  });

  pgm.createTable(
    'oauth_accounts',
    {
      id: 'id',
      user_id: {
        type: 'integer',
        notNull: true,
        references: '"users"(id)',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      provider: {
        type: 'text',
        notNull: true,
        check: "provider IN ('google')",
      },
      provider_account_id: { type: 'text', notNull: true },
      provider_email: { type: 'varchar(255)', default: null },
      created_at: {
        type: 'timestamp',
        notNull: true,
        default: pgm.func('current_timestamp'),
      },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('oauth_accounts', ['provider', 'provider_account_id'], {
    name: 'uq_oauth_provider_account',
    unique: true,
    ifNotExists: true,
  });
  pgm.createIndex('oauth_accounts', ['user_id'], {
    name: 'idx_oauth_accounts_user_id',
    ifNotExists: true,
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropIndex('oauth_accounts', ['user_id'], {
    name: 'idx_oauth_accounts_user_id',
    ifExists: true,
  });
  pgm.dropIndex('oauth_accounts', ['provider', 'provider_account_id'], {
    name: 'uq_oauth_provider_account',
    ifExists: true,
  });
  pgm.dropTable('oauth_accounts', { ifExists: true });

  pgm.dropIndex('verification_tokens', ['expires_at'], {
    name: 'idx_verification_tokens_expires',
    ifExists: true,
  });
  pgm.dropIndex('verification_tokens', ['user_id', 'type'], {
    name: 'idx_verification_tokens_user_type',
    ifExists: true,
  });
  pgm.dropTable('verification_tokens', { ifExists: true });

  pgm.dropColumns(
    'users',
    ['email_verified_at', 'role', 'onboarding_completed_at', 'locale'],
    { ifExists: true },
  );
};
