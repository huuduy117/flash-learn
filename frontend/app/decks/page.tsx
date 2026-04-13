"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { DeckCard } from "@/components/deck-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/auth-context";
import { deckService } from "@/services/deck.service";
import { Deck } from "@/lib/types";

export default function DecksPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
      return;
    }

    if (isInitializing) {
      return;
    }

    const loadDecks = async () => {
      try {
        const fetchedDecks = await deckService.getDecks();
        setDecks(fetchedDecks);
      } catch (error) {
        console.error("Failed to load decks:", error);
        setDecks([]);
      } finally {
        setLoading(false);
      }
    };

    loadDecks();
  }, [isAuthenticated, isInitializing, router]);

  const handleDeleteDeck = async (deckId: string | number) => {
    try {
      await deckService.deleteDeck(Number(deckId));
      setDecks((prev) => prev.filter((d) => String(d.id) !== String(deckId)));
    } catch (error) {
      console.error("Failed to delete deck:", error);
    }
  };

  const normalizedSearchQuery = searchQuery.toLowerCase();

  const filteredDecks = decks.filter((deck) => {
    const name = deck.name?.toString().toLowerCase() ?? "";
    const topic = deck.topic?.toString().toLowerCase() ?? "";

    return (
      name.includes(normalizedSearchQuery) ||
      topic.includes(normalizedSearchQuery)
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

      <main className="md:ml-20 p-4 md:p-6 lg:p-8">
        <div className="max-w-5xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl font-bold text-foreground">My Decks</h1>
              <p className="text-muted-foreground">
                Manage your flashcard collections
              </p>
            </div>
            <Button asChild className="rounded-xl">
              <Link href="/decks/new">
                <Plus className="mr-2 h-4 w-4" />
                New Deck
              </Link>
            </Button>
          </div>

          {/* Search */}
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search decks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-11 pl-10 rounded-xl"
            />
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
