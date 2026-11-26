/**
 * One-time backfill for cards created before `interval_days` existed.
 *
 * Legacy rows only recorded `repetitions`, so SM-2 had to guess the interval.
 * Without this backfill every legacy card (repetitions >= 3) would compute
 * interval = round(0 * EF) = 1 on its next review.
 *
 * Mapping follows SM-2's canonical early intervals (1, 6) and then
 * 6 * 2.5^(n-2) for the missing history.
 *
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const up = (pgm) => {
  pgm.sql(`
    UPDATE cards
       SET interval_days = CASE
             WHEN repetitions <= 0 THEN 0
             WHEN repetitions = 1 THEN 1
             WHEN repetitions = 2 THEN 6
             ELSE GREATEST(1, ROUND(6 * POWER(2.5, repetitions - 2)))
           END
     WHERE interval_days = 0
       AND repetitions > 0;
  `);
};

/**
 * @param pgm {import('node-pg-migrate').MigrationBuilder}
 */
export const down = (pgm) => {
  pgm.sql(
    "UPDATE cards SET interval_days = 0 WHERE interval_days > 0 AND repetitions > 0",
  );
};
