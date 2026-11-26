"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Flame, Play } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { Header } from "@/components/header";
import { DeckCard } from "@/components/deck-card";
import { UserProfileCard } from "@/components/user-profile-card";
import { StreakCalendar } from "@/components/streak-calendar";
import { LandingPage } from "@/components/landing-page";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useDecks, useDeleteDeck } from "@/hooks/use-decks";
import { useStudyStats } from "@/hooks/use-study-stats";
import { useUserProfile } from "@/hooks/use-user";
import { Deck, DeckType, StreakDay } from "@/lib/types";

// A pool of learning quotes — rotated by day so it changes daily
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

/** Returns the same quote for the entire day (changes at midnight). */
function getDailyQuote(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) /
      86400000,
  );
  return QUOTES[dayOfYear % QUOTES.length];
}

/**
 * Build a 30-day streak calendar from an array of studied date strings (YYYY-MM-DD).
 */
function buildStreakDays(studyDates: string[]): StreakDay[] {
  const dateSet = new Set(studyDates);
  const days: StreakDay[] = [];
  const today = new Date();

  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() - i);
    const dateStr = date.toISOString().slice(0, 10); // YYYY-MM-DD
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
    // Wait for the server to revoke the refresh token / clear cookies before
    // navigating, otherwise the middleware still sees a session and bounces
    // the user back to the dashboard.
    await logout();
    router.replace("/login");
  };

  const handleDeleteDeck = async (deck: Deck) => {
    console.log("[Dashboard] Deleting deck:", deck.id, deck.name);
    try {
      await deleteDeckMutation.mutateAsync(Number(deck.id));
    } catch (error) {
      console.error("Failed to delete deck:", error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Flame className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
          <p className="text-muted-foreground">Loading your library...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-20">
        <div className="flex flex-col lg:flex-row">
          {/* Main Content Area */}
          <div className="flex-1 p-4 md:p-6 lg:pr-0">
            <Header
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />

            {/* Hero Section */}
            <div className="mt-6 rounded-2xl bg-card p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10">
                  <Flame className="h-8 w-8 text-primary" />
                </div>
                <div className="flex-1">
                  <h1 className="text-2xl font-bold text-foreground md:text-3xl">
                    Welcome back, {user?.name}
                  </h1>
                  <p className="mt-1 text-muted-foreground">
                    {decks.length === 0
                      ? "Create your first deck to get started"
                      : `You have ${decks.length} deck${decks.length === 1 ? "" : "s"}${
                          (stats?.totalDueCards ?? 0) > 0
                            ? ` · ${stats?.totalDueCards} card${stats?.totalDueCards === 1 ? "" : "s"} due today`
                            : ""
                        }`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    {(stats?.totalDueCards ?? 0) > 0 && (
                      <Button asChild className="rounded-xl px-6">
                        <Link href="/study/today">
                          <Play className="mr-2 h-4 w-4" />
                          Review {stats?.totalDueCards} Due
                        </Link>
                      </Button>
                    )}
                    <Button
                      asChild
                      variant={(stats?.totalDueCards ?? 0) > 0 ? "outline" : "default"}
                      className="rounded-xl px-6"
                    >
                      <Link href="/decks/new">
                        <Plus className="mr-2 h-4 w-4" />
                        Add new
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Decks Grid */}
            <div className="mt-8">
              {decks.length > 0 && (
                <div className="flex items-center justify-between gap-3 mb-4">
                  <h2 className="text-lg font-semibold text-foreground">
                    Your Decks
                  </h2>
                  <div className="flex items-center gap-1 rounded-xl bg-muted/60 p-1">
                    {(["all", "language", "knowledge"] as const).map(
                      (filter) => (
                        <Button
                          key={filter}
                          type="button"
                          size="sm"
                          variant={trackFilter === filter ? "default" : "ghost"}
                          className="h-7 rounded-lg px-2.5 text-xs capitalize"
                          onClick={() => setTrackFilter(filter)}
                        >
                          {filter}
                        </Button>
                      ),
                    )}
                  </div>
                </div>
              )}

              {decks.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground mb-4">
                    No decks yet. Create one to get started!
                  </p>
                  <Button asChild>
                    <Link href="/decks/new">Create First Deck</Link>
                  </Button>
                </div>
              ) : filteredDecks.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">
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
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="w-full shrink-0 p-4 md:p-6 lg:w-80 xl:w-96">
            <div className="sticky top-6 flex flex-col gap-4">
              {user && (
                <UserProfileCard
                  user={{
                    id: user.id ? String(user.id) : "0",
                    name: user.name,
                    email: user.email,
                    avatar: profile?.avatar ?? user.avatar ?? undefined,
                    role: "Member",
                    streak: stats?.streak ?? 0,
                    totalCards: stats?.totalCards ?? 0,
                    studiedToday: stats?.studiedToday ?? 0,
                  }}
                  quote={quote}
                  onLogout={handleLogout}
                />
              )}
              {/* Streak Calendar built from real study dates */}
              <StreakCalendar streakDays={buildStreakDays(stats?.studyDates ?? [])} />
            </div>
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Flame className="h-12 w-12 text-primary mx-auto mb-4 animate-pulse" />
          <p className="text-muted-foreground">Loading FlashLearn...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return <DashboardContent />;
}
