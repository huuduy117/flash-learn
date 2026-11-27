"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Play, Snowflake } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { Header } from "@/components/header";
import { DeckCard } from "@/components/deck-card";
import { UserProfileCard } from "@/components/user-profile-card";
import { StreakCalendar } from "@/components/streak-calendar";
import { LandingPage } from "@/components/landing-page";
import { EmailVerificationBanner } from "@/components/email-verification-banner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useDecks, useDeleteDeck } from "@/hooks/use-decks";
import { useStudyStats } from "@/hooks/use-study-stats";
import { useUserProfile } from "@/hooks/use-user";
import { Deck, DeckType, StreakDay } from "@/lib/types";
import { cn } from "@/lib/utils";

const QUOTES = [
  "The more that you read, the more things you will know.",
  "Learning never exhausts the mind.",
  "Education is the passport to the future.",
  "The beautiful thing about learning is that no one can take it away from you.",
  "Live as if you were to die tomorrow. Learn as if you were to live forever.",
  "An investment in knowledge pays the best interest.",
  "The Expert in anything was once a Beginner.",
  "Push yourself, because no one else is going to do it for you.",
  "Strive for progress, not perfection.",
  "Knowledge is power.",
  "Success is the sum of small efforts repeated day in and day out.",
  "The secret of getting ahead is getting started.",
];

function getDailyQuote(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) /
      86400000,
  );
  return QUOTES[dayOfYear % QUOTES.length];
}

function buildStreakDays(studyDates: string[]): StreakDay[] {
  const dateSet = new Set(studyDates);
  const days: StreakDay[] = [];
  const today = new Date();

  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateStr = date.toISOString().slice(0, 10);
    days.push({ date, studied: dateSet.has(dateStr) });
  }

  return days;
}

function DashboardContent() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState<"all" | DeckType>("all");

  const { data: decks = [], isLoading: isDecksLoading } = useDecks();
  const { data: stats, isLoading: isStatsLoading } = useStudyStats();
  const { data: profile } = useUserProfile();
  const deleteDeckMutation = useDeleteDeck();

  const loading = isDecksLoading || isStatsLoading;
  const quote = getDailyQuote();

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return decks.filter((deck) => {
      if (trackFilter !== "all" && deck.deckType !== trackFilter) {
        return false;
      }
      if (!q) return true;
      const name = deck.name?.toLowerCase() ?? "";
      const topic = deck.topic?.toLowerCase() ?? "";
      const desc = deck.description?.toLowerCase() ?? "";
      const tags = (deck.tags ?? []).join(" ").toLowerCase();
      return (
        name.includes(q) ||
        topic.includes(q) ||
        desc.includes(q) ||
        tags.includes(q)
      );
    });
  }, [decks, searchQuery, trackFilter]);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const handleDeleteDeck = async (deck: Deck) => {
    try {
      await deleteDeckMutation.mutateAsync(Number(deck.id));
    } catch (error) {
      console.error("Failed to delete deck:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 flex min-h-screen items-center justify-center p-6">
          <p className="text-sm text-muted-foreground">Loading library</p>
        </main>
      </div>
    );
  }

  const totalDue = stats?.totalDueCards ?? 0;
  const studiedToday = stats?.studiedToday ?? 0;
  const dailyGoal = stats?.dailyGoal ?? profile?.dailyGoal ?? 20;
  const goalProgress =
    stats?.goalProgress ??
    (dailyGoal > 0 ? Math.min(100, Math.round((studiedToday / dailyGoal) * 100)) : 0);
  const streak = stats?.streak ?? 0;
  const streakFreezes = stats?.streakFreezes ?? profile?.streakFreezes ?? 1;
  const totalCards = stats?.totalCards ?? 0;

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60">
        <div className="mx-auto max-w-[1440px] px-6 py-6 md:px-8">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />

          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-start">
            {/* Main column */}
            <div className="min-w-0 flex-1 space-y-8">
              <EmailVerificationBanner />
              {decks.length === 0 && profile?.onboardingCompleted === false && (
                <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      Get started in 60 seconds
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Pick your track, set a daily goal, and launch a 10-card starter deck.
                    </p>
                  </div>
                  <Button asChild className="h-9 shrink-0 rounded-lg px-4 text-sm font-medium">
                    <Link href="/onboarding">Start quick setup</Link>
                  </Button>
                </div>
              )}
              {/* Contextual Header */}
              <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-[28px] font-medium leading-[1.15] text-foreground">
                    Library
                  </h1>
                  <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
                    {decks.length === 0
                      ? "Create a deck to start building your spaced-repetition queue"
                      : `${decks.length} deck${decks.length === 1 ? "" : "s"} · ${totalCards} cards · ${totalDue} due today`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {totalDue > 0 && (
                    <Button asChild className="h-9 rounded-lg px-4 text-sm font-medium">
                      <Link href="/study/today">
                        <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                        Review {totalDue} due
                      </Link>
                    </Button>
                  )}
                  <Button
                    asChild
                    variant={totalDue > 0 ? "outline" : "default"}
                    className="h-9 rounded-lg px-4 text-sm font-medium"
                  >
                    <Link href="/decks/new">
                      <Plus className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                      New deck
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Numbers-only stat cards */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs text-muted-foreground">Due today</p>
                  <p
                    className={cn(
                      "mt-2 text-3xl font-medium leading-none tabular-nums",
                      totalDue > 0
                        ? "text-[var(--ink-accent)]"
                        : "text-foreground",
                    )}
                  >
                    {totalDue}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Across {decks.length} deck{decks.length === 1 ? "" : "s"}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs text-muted-foreground">Reviewed today</p>
                  <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                    {studiedToday}
                    <span className="text-lg font-normal text-muted-foreground">
                      /{dailyGoal}
                    </span>
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-300"
                      style={{ width: `${goalProgress}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs text-muted-foreground">Current streak</p>
                  <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                    {streak}d
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
                    <Snowflake className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                    {streakFreezes} streak freeze{streakFreezes === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              {/* Decks section */}
              <section>
                {decks.length > 0 && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-base font-medium text-foreground">
                      Decks
                    </h2>
                    <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/60 p-1">
                      {(["all", "language", "knowledge"] as const).map(
                        (filter) => (
                          <button
                            key={filter}
                            type="button"
                            onClick={() => setTrackFilter(filter)}
                            className={cn(
                              "h-7 rounded-md px-3 text-xs capitalize transition-colors duration-150",
                              trackFilter === filter
                                ? "bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                                : "font-normal text-muted-foreground hover:text-foreground",
                            )}
                          >
                            {filter}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                )}

                {decks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                    <p className="text-sm text-muted-foreground">
                      No decks yet. Create your first deck or generate a learning path.
                    </p>
                    <div className="mt-4 flex justify-center gap-2">
                      <Button asChild className="h-9 rounded-lg px-4 text-sm font-medium">
                        <Link href="/decks/new">Create deck</Link>
                      </Button>
                      <Button
                        asChild
                        variant="outline"
                        className="h-9 rounded-lg px-4 text-sm font-medium"
                      >
                        <Link href="/paths">Learning paths</Link>
                      </Button>
                    </div>
                  </div>
                ) : filteredDecks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                    <p className="text-sm text-muted-foreground">
                      No decks match &ldquo;{searchQuery}&rdquo;
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {filteredDecks.map((deck) => (
                      <DeckCard
                        key={deck.id}
                        deck={deck}
                        onEdit={(d) => router.push(`/decks/${d.id}`)}
                        onDelete={handleDeleteDeck}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Rail */}
            <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-6 lg:w-80">
              <StreakCalendar
                streakDays={buildStreakDays(stats?.studyDates ?? [])}
              />
              {user && (
                <UserProfileCard
                  user={{
                    id: user.id ? String(user.id) : "0",
                    name: user.name,
                    email: user.email,
                    avatar: profile?.avatar ?? user.avatar ?? undefined,
                    role: user.email,
                    streak,
                    totalCards,
                    studiedToday,
                  }}
                  quote={quote}
                  onLogout={handleLogout}
                />
              )}
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function HomePage() {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <p className="text-sm text-muted-foreground">Loading FlashLearn</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return <DashboardContent />;
}
