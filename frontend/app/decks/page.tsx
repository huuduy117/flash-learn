"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { DeckCard } from "@/components/deck-card";
import { ImportDeckDialog } from "@/components/import-deck-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { useDecks, useDeleteDeck } from "@/hooks/use-decks";
import { Deck, DeckType } from "@/lib/types";

export default function DecksPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();
  const { data: decks = [], isLoading: isDecksLoading } = useDecks();
  const deleteDeckMutation = useDeleteDeck();
  const loading = isInitializing || isDecksLoading;
  const [searchQuery, setSearchQuery] = useState("");
  const [trackFilter, setTrackFilter] = useState<"all" | DeckType>("all");

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  const handleDeleteDeck = async (deck: Deck) => {
    try {
      await deleteDeckMutation.mutateAsync(Number(deck.id));
    } catch (error) {
      console.error("Failed to delete deck:", error);
    }
  };

  const normalizedSearchQuery = searchQuery.trim().toLowerCase();

  const filteredDecks = decks.filter((deck) => {
    if (trackFilter !== "all" && deck.deckType !== trackFilter) {
      return false;
    }
    if (!normalizedSearchQuery) return true;

    const name = deck.name?.toString().toLowerCase() ?? "";
    const topic = deck.topic?.toString().toLowerCase() ?? "";
    const tags = (deck.tags ?? []).join(" ").toLowerCase();

    return (
      name.includes(normalizedSearchQuery) ||
      topic.includes(normalizedSearchQuery) ||
      tags.includes(normalizedSearchQuery)
    );
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading decks...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60 p-4 md:p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-bold text-foreground">My Decks</h1>
              <p className="text-muted-foreground">
                Manage your flashcard collections
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ImportDeckDialog />
              <Button asChild className="h-9 rounded-lg">
                <Link href="/decks/new">
                  <Plus className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                  New deck
                </Link>
              </Button>
            </div>
          </div>

          {/* Search & Track Filter */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search decks or tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-11 pl-10 rounded-xl"
              />
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-muted/60 p-1 self-start">
              {(["all", "language", "knowledge"] as const).map((filter) => (
                <Button
                  key={filter}
                  type="button"
                  size="sm"
                  variant={trackFilter === filter ? "default" : "ghost"}
                  className="rounded-lg capitalize"
                  onClick={() => setTrackFilter(filter)}
                >
                  {filter}
                </Button>
              ))}
            </div>
          </div>

          {/* Decks Grid */}
          {filteredDecks.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-border p-12 text-center">
              <p className="text-muted-foreground mb-4">
                {searchQuery
                  ? "No decks match your search"
                  : "You have no decks yet. Create your first one!"}
              </p>
              {!searchQuery && (
                <Button asChild className="rounded-xl">
                  <Link href="/decks/new">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Deck
                  </Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
      </main>
    </div>
  );
}
