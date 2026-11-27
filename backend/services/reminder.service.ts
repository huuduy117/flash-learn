import { db } from "../db/index";
import { logger } from "../logger";
import { sendStudyReminderEmail } from "./email.service";

const REMINDER_COOLDOWN_MS = 20 * 60 * 60 * 1000;

export function isValidTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function getLocalHourInTimezone(date: Date, timeZone: string): number {
  const safeTz = isValidTimezone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    hour: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  // Node Intl can emit "24" for midnight in some locales.
  return rawHour === 24 ? 0 : rawHour;
}

export function isUserDueForReminder(input: {
  now: Date;
  timezone: string;
  reminderHour: number;
  lastReminderSentAt: Date | string | null;
  dueCount: number;
  streak: number;
  lastStudyDate: Date | string | null;
}): boolean {
  const todayUtc = input.now.toISOString().slice(0, 10);
  const lastStudied = input.lastStudyDate
    ? String(input.lastStudyDate).slice(0, 10)
    : null;
  const studiedToday = lastStudied === todayUtc;
  const streakAtRisk = input.streak > 0 && !studiedToday;

  if (input.dueCount <= 0 && !streakAtRisk) {
    return false;
  }

  if (input.lastReminderSentAt) {
    const sentAtMs = new Date(input.lastReminderSentAt).getTime();
    if (
      Number.isFinite(sentAtMs) &&
      input.now.getTime() - sentAtMs < REMINDER_COOLDOWN_MS
    ) {
      return false;
    }
  }

  const localHour = getLocalHourInTimezone(input.now, input.timezone || "UTC");
  return localHour === input.reminderHour;
}

export interface ReminderRunSummary {
  checked: number;
  eligible: number;
  sent: number;
  failed: number;
}

const REMINDER_BATCH_LIMIT = 200;
const REMINDER_CONCURRENCY = 5;

export async function runStudyRemindersJob(
  now: Date = new Date(),
): Promise<ReminderRunSummary> {
  const { rows } = await db.query<{
    id: number;
    name: string | null;
    email: string;
    streak: number;
    last_study_date: string | null;
    reminder_hour: number;
    timezone: string;
    last_reminder_sent_at: Date | null;
    due_count: string;
  }>(
    `SELECT
       u.id,
       u.name,
       u.email,
       u.streak,
       u.last_study_date::text AS last_study_date,
       u.reminder_hour,
       u.timezone,
       u.last_reminder_sent_at,
       COUNT(c.id)::text AS due_count
     FROM users u
     LEFT JOIN decks d ON d.user_id = u.id
     LEFT JOIN cards c ON c.deck_id = d.id
       AND (c.next_review IS NULL OR c.next_review <= CURRENT_TIMESTAMP)
     WHERE u.email_reminders_enabled = TRUE
       AND u.email_verified_at IS NOT NULL
       AND (
         u.last_reminder_sent_at IS NULL
         OR u.last_reminder_sent_at < CURRENT_TIMESTAMP - INTERVAL '20 hours'
       )
     GROUP BY u.id
     ORDER BY u.last_reminder_sent_at ASC NULLS FIRST, u.id ASC
     LIMIT $1`,
    [REMINDER_BATCH_LIMIT],
  );

  const dueUsers = rows.filter((row) =>
    isUserDueForReminder({
      now,
      timezone: row.timezone,
      reminderHour: row.reminder_hour,
      lastReminderSentAt: row.last_reminder_sent_at,
      dueCount: Number(row.due_count ?? 0),
      streak: Number(row.streak ?? 0),
      lastStudyDate: row.last_study_date,
    }),
  );

  const todayUtc = now.toISOString().slice(0, 10);
  let eligible = 0;
  let sent = 0;
  let failed = 0;

  for (let i = 0; i < dueUsers.length; i += REMINDER_CONCURRENCY) {
    const batch = dueUsers.slice(i, i + REMINDER_CONCURRENCY);
    await Promise.all(
      batch.map(async (row) => {
        // Claim cooldown atomically before sending so overlapping cron runs cannot double-email
        const claim = await db.query(
          `UPDATE users
           SET last_reminder_sent_at = CURRENT_TIMESTAMP
           WHERE id = $1
             AND (
               last_reminder_sent_at IS NULL
               OR last_reminder_sent_at < CURRENT_TIMESTAMP - INTERVAL '20 hours'
             )
           RETURNING id`,
          [row.id],
        );
        if ((claim.rowCount ?? 0) === 0) return;

        eligible++;
        const dueCount = Number(row.due_count ?? 0);
        const streak = Number(row.streak ?? 0);
        const streakAtRisk = streak > 0 && row.last_study_date !== todayUtc;

        try {
          await sendStudyReminderEmail({
            to: row.email,
            name: row.name,
            dueCount,
            streak,
            streakAtRisk,
          });
          sent++;
        } catch (error) {
          await db
            .query(
              "UPDATE users SET last_reminder_sent_at = $2 WHERE id = $1",
              [row.id, row.last_reminder_sent_at],
            )
            .catch(() => undefined);
          failed++;
          logger.warn({ err: error, userId: row.id }, "study_reminder_send_failed");
        }
      }),
    );
  }

  return {
    checked: rows.length,
    eligible,
    sent,
    failed,
  };
}
