export interface StreakInput {
  currentStreak: number;
  daysDiff: number | null;
  streakFreezes: number;
}

export interface StreakOutcome {
  streak: number;
  changed: boolean;
  freezeUsed: boolean;
  remainingFreezes: number;
}

/**
 * Computes next streak day progression, consuming one Streak Freeze if the
 * user missed exactly one day (`daysDiff === 2`) with an active streak.
 */
export function calculateStreakUpdate(input: StreakInput): StreakOutcome {
  const current = Math.max(0, Math.floor(input.currentStreak || 0));
  const freezes = Math.max(0, Math.floor(input.streakFreezes || 0));

  if (input.daysDiff === 0) {
    return {
      streak: current,
      changed: false,
      freezeUsed: false,
      remainingFreezes: freezes,
    };
  }

  if (input.daysDiff === 1) {
    return {
      streak: current + 1,
      changed: true,
      freezeUsed: false,
      remainingFreezes: freezes,
    };
  }

  if (input.daysDiff === 2 && current > 0 && freezes > 0) {
    return {
      streak: current + 1,
      changed: true,
      freezeUsed: true,
      remainingFreezes: freezes - 1,
    };
  }

  return {
    streak: 1,
    changed: true,
    freezeUsed: false,
    remainingFreezes: freezes,
  };
}

export interface DailyReviewPoint {
  date: string;
  count: number;
  passed: number;
}

export interface DueForecastPoint {
  date: string;
  count: number;
}

const isoDayOffset = (baseDate: Date, offsetDays: number): string => {
  const d = new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth(),
      baseDate.getUTCDate() + offsetDays,
    ),
  );
  return d.toISOString().slice(0, 10);
};

export function buildDailySeries(
  rows: Array<{ date: string; count: number; passed?: number }>,
  days: number,
  now: Date = new Date(),
): DailyReviewPoint[] {
  const byDate = new Map<string, { count: number; passed: number }>();
  for (const row of rows) {
    byDate.set(row.date, {
      count: Number(row.count || 0),
      passed: Number(row.passed || 0),
    });
  }

  const out: DailyReviewPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = isoDayOffset(now, -i);
    const hit = byDate.get(date);
    out.push({
      date,
      count: hit?.count ?? 0,
      passed: hit?.passed ?? 0,
    });
  }
  return out;
}

export function buildForecastSeries(
  rows: Array<{ date: string; count: number }>,
  days: number,
  now: Date = new Date(),
): DueForecastPoint[] {
  const byDate = new Map<string, number>();
  for (const row of rows) {
    byDate.set(row.date, Number(row.count || 0));
  }

  const out: DueForecastPoint[] = [];
  for (let i = 0; i < days; i++) {
    const date = isoDayOffset(now, i);
    out.push({
      date,
      count: byDate.get(date) ?? 0,
    });
  }
  return out;
}
