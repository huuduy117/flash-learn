"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play, Snowflake } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppSidebar } from "@/components/app-sidebar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useAnalyticsOverview } from "@/hooks/use-analytics";
import { cn } from "@/lib/utils";

const formatShortDay = (iso: string) => iso.slice(5); // MM-DD

function heatIntensityClass(count: number): string {
  if (count <= 0) return "bg-muted";
  if (count <= 5) return "bg-primary/25";
  if (count <= 15) return "bg-primary/50";
  if (count <= 30) return "bg-primary/75";
  return "bg-primary";
}

export default function AnalyticsPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();
  const { data, isLoading, error } = useAnalyticsOverview();

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  const heatmapWeeks = useMemo(() => {
    const items = data?.heatmap ?? [];
    if (items.length === 0) return [];
    const weeks: Array<Array<{ date: string; count: number }>> = [];
    for (let i = 0; i < items.length; i += 7) {
      weeks.push(items.slice(i, i + 7));
    }
    return weeks;
  }, [data?.heatmap]);

  if (isInitializing || isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 flex min-h-screen items-center justify-center p-6">
          <p className="text-sm text-muted-foreground">Loading analytics…</p>
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 flex min-h-screen flex-col items-center justify-center gap-3 p-6">
          <p className="text-sm text-destructive">
            {error instanceof Error
              ? error.message
              : "Could not load analytics."}
          </p>
          <Button asChild variant="outline" className="h-9 rounded-lg">
            <Link href="/">Back to library</Link>
          </Button>
        </main>
      </div>
    );
  }

  const { summary, dailyReviews, dueForecast, cardStates, weakestDecks } = data;
  const totalStateCards =
    cardStates.new +
    cardStates.learning +
    cardStates.review +
    cardStates.relearning;

  const avgSeconds =
    summary.avgResponseTimeMs !== null
      ? `${(summary.avgResponseTimeMs / 1000).toFixed(1)}s`
      : "—";

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60 p-6 md:p-8">
        <div className="mx-auto max-w-[1280px] space-y-8">
          {/* Header */}
          <div className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-[28px] font-medium leading-[1.15] text-foreground">
                Analytics
              </h1>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Retention accuracy, daily goal progress, and upcoming review load
              </p>
            </div>

            {summary.dueNow > 0 && (
              <Button asChild className="h-9 rounded-lg px-4 text-sm font-medium">
                <Link href="/study/today">
                  <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                  Review {summary.dueNow} due
                </Link>
              </Button>
            )}
          </div>

          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">30d retention</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {summary.retention30d !== null ? `${summary.retention30d}%` : "—"}
              </p>
              <p className="mt-2 font-mono text-xs tabular-nums text-muted-foreground">
                7d:{" "}
                {summary.retention7d !== null ? `${summary.retention7d}%` : "—"} ·{" "}
                {summary.totalReviews30d} reviews
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Daily goal</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {summary.studiedToday}
                <span className="text-lg font-normal text-muted-foreground">
                  /{summary.dailyGoal}
                </span>
              </p>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${summary.goalProgress}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Streak &amp; freezes</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {summary.streak}d
              </p>
              <p className="mt-2 flex items-center gap-1.5 font-mono text-xs tabular-nums text-muted-foreground">
                <Snowflake className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                {summary.streakFreezes} freeze
                {summary.streakFreezes === 1 ? "" : "s"} available
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Average recall speed</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {avgSeconds}
              </p>
              <p className="mt-2 font-mono text-xs tabular-nums text-muted-foreground">
                {summary.dueNow} due · {summary.totalCards} total
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">
                  Daily reviews (last 30 days)
                </h2>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {summary.totalReviews30d} total
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dailyReviews}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDay}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={24}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Reviews"
                      fill="var(--primary)"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-medium text-foreground">
                  Due forecast (next 14 days)
                </h2>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  Includes {summary.dueNow} due today
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dueForecast}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="date"
                      tickFormatter={formatShortDay}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      minTickGap={16}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                      tickLine={false}
                      axisLine={false}
                      width={32}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "var(--card)",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="count"
                      name="Due cards"
                      fill="var(--primary)"
                      fillOpacity={0.8}
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Card States + Heatmap */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <h2 className="text-sm font-medium text-foreground">
                Card mastery stages
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Distribution across all {totalStateCards} flashcards
              </p>

              <div className="mt-5 space-y-3">
                {(
                  [
                    { label: "Review (graduated)", value: cardStates.review, tone: "bg-primary" },
                    { label: "Learning", value: cardStates.learning, tone: "bg-foreground/60" },
                    { label: "Relearning", value: cardStates.relearning, tone: "bg-destructive/80" },
                    { label: "New (unseen)", value: cardStates.new, tone: "bg-muted-foreground/40" },
                  ] as const
                ).map((item) => {
                  const pct =
                    totalStateCards > 0
                      ? Math.round((item.value / totalStateCards) * 100)
                      : 0;
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-mono tabular-nums text-foreground">
                          {item.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className={cn("h-full rounded-full", item.tone)}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-border bg-card p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-medium text-foreground">
                    365-day activity
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Daily review consistency across the past year
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <span>Less</span>
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-muted" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-primary/25" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-primary/50" />
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-primary" />
                  <span>More</span>
                </div>
              </div>

              <div className="overflow-x-auto pb-1">
                <div className="inline-flex gap-1">
                  {heatmapWeeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-1">
                      {week.map((day) => (
                        <div
                          key={day.date}
                          title={`${day.date}: ${day.count} reviews`}
                          className={cn(
                            "h-2.5 w-2.5 rounded-[2px]",
                            heatIntensityClass(day.count),
                          )}
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Weakest Decks */}
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-foreground">
                  Decks needing attention
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Prioritized by due queue, lapses, and ease factor
                </p>
              </div>
              <Button asChild variant="outline" className="h-8 rounded-lg text-xs">
                <Link href="/decks">All decks</Link>
              </Button>
            </div>

            {weakestDecks.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Add flashcards to your decks to start tracking mastery metrics.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {weakestDecks.map((deck) => (
                  <div
                    key={deck.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/decks/${deck.id}`}
                        className="truncate text-sm font-medium text-foreground hover:text-primary"
                      >
                        {deck.name}
                      </Link>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-muted-foreground">
                        {deck.dueCount} due · {deck.lapses} lapses · avg ease{" "}
                        {deck.avgEase.toFixed(2)} · {deck.totalCards} cards
                      </p>
                    </div>
                    <Button
                      asChild
                      size="sm"
                      variant={deck.dueCount > 0 ? "default" : "outline"}
                      className="h-8 shrink-0 rounded-lg text-xs"
                    >
                      <Link
                        href={
                          deck.dueCount > 0
                            ? `/study/${deck.id}`
                            : `/study/${deck.id}?scope=cram-all`
                        }
                      >
                        <Play className="mr-1.5 h-3.5 w-3.5" strokeWidth={1.5} />
                        {deck.dueCount > 0 ? "Study due" : "Practice"}
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
