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
      daily_goal: {
        type: 'integer',
        notNull: true,
        default: 20,
        check: 'daily_goal >= 1 AND daily_goal <= 500',
      },
      streak_freezes: {
        type: 'integer',
        notNull: true,
        default: 1,
        check: 'streak_freezes >= 0 AND streak_freezes <= 10',
      },
      last_freeze_used_at: { type: 'date', default: null },
      email_reminders_enabled: {
        type: 'boolean',
        notNull: true,
        default: false,
      },
      reminder_hour: {
        type: 'integer',
        notNull: true,
        default: 19,
        check: 'reminder_hour >= 0 AND reminder_hour <= 23',
      },
      timezone: {
        type: 'varchar(64)',
        notNull: true,
        default: 'UTC',
      },
      last_reminder_sent_at: { type: 'timestamp', default: null },
    },
    { ifNotExists: true },
  );

  pgm.createIndex('users', ['email_reminders_enabled'], {
    name: 'idx_users_email_reminders',
    ifNotExists: true,
  });
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 * @param run {() => void | undefined}
 * @returns {Promise<void> | void}
 */
export const down = (pgm) => {
  pgm.dropIndex('users', ['email_reminders_enabled'], {
    name: 'idx_users_email_reminders',
    ifExists: true,
  });

  pgm.dropColumns(
    'users',
    [
      'daily_goal',
      'streak_freezes',
      'last_freeze_used_at',
      'email_reminders_enabled',
      'reminder_hour',
      'timezone',
      'last_reminder_sent_at',
    ],
    { ifExists: true },
  );
};
