"use client";

import React, { memo, useMemo } from "react";
import { cn } from "@/lib/utils";
import type { StreakDay } from "@/lib/types";

interface StreakCalendarProps {
  streakDays: StreakDay[];
}

const monthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
});

export const StreakCalendar = memo(function StreakCalendar({
  streakDays,
}: StreakCalendarProps) {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  const firstDayOfMonth = new Date(currentYear, currentMonth, 1);
  const startingDayOfWeek = firstDayOfMonth.getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const calendarDays: (number | null)[] = [];
  const adjustedStartDay = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1;
  for (let i = 0; i < adjustedStartDay; i++) {
    calendarDays.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  const studiedDatesSet = useMemo(() => {
    const set = new Set<string>();
    streakDays.forEach((sd) => {
      if (sd.studied) {
        const d = sd.date;
        const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        set.add(ds);
      }
    });
    return set;
  }, [streakDays]);

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-`;
  const activeDaysThisMonth = Array.from(studiedDatesSet).filter((d) =>
    d.startsWith(monthPrefix),
  ).length;

  const isDayStudied = (day: number): boolean => {
    const ds = `${monthPrefix}${String(day).padStart(2, "0")}`;
    return studiedDatesSet.has(ds);
  };

  const isToday = (day: number): boolean => day === today.getDate();

  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium text-foreground">
          {monthFormatter.format(today)}
        </h2>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {activeDaysThisMonth} active
        </span>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {weekDays.map((day) => (
          <div
            key={day}
            className="py-1 text-xs font-normal text-muted-foreground"
          >
            {day}
          </div>
        ))}

        {calendarDays.map((day, index) => (
          <div
            key={index}
            className={cn(
              "mx-auto flex h-8 w-8 items-center justify-center rounded-md font-mono text-xs tabular-nums",
              day === null && "invisible",
              day !== null &&
                isDayStudied(day) &&
                "bg-primary font-medium text-primary-foreground",
              day !== null &&
                isToday(day) &&
                !isDayStudied(day) &&
                "border border-primary text-foreground",
              day !== null &&
                !isDayStudied(day) &&
                !isToday(day) &&
                "text-muted-foreground",
            )}
          >
            {day}
          </div>
        ))}
      </div>
    </div>
  );
});
