"use client";

import { Suspense, useEffect, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { StudySessionRunner } from "@/components/study-session-runner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/auth-context";
import { useDeck } from "@/hooks/use-deck";
import { useDeckCards, useDueCards } from "@/hooks/use-cards";
import type { StudyCardItem, StudyMode, StudyScope } from "@/lib/types";

const VALID_MODES = new Set<StudyMode>(["flashcard", "quiz", "typing", "cloze"]);
const VALID_SCOPES = new Set<StudyScope>(["due", "cram-all", "cram-hard"]);

function StudyModeContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, isInitializing } = useAuth();
  const deckId = Number(params.id as string);

  const modeParam = searchParams.get("mode") as StudyMode | null;
  const scopeParam = searchParams.get("scope") as StudyScope | null;
  const initialMode: StudyMode =
    modeParam && VALID_MODES.has(modeParam) ? modeParam : "flashcard";
  const initialScope: StudyScope =
    scopeParam && VALID_SCOPES.has(scopeParam) ? scopeParam : "due";

  const { data: deck, isLoading: isDeckLoading } = useDeck(deckId);
  const { data: fetchedDueCards = [], isLoading: isDueLoading } =
    useDueCards(deckId);
  const { data: fetchedAllCards = [], isLoading: isAllLoading } =
    useDeckCards(deckId);

  const loading =
    isInitializing || isDeckLoading || isDueLoading || isAllLoading;

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  const enrichCard = useMemo(() => {
    return (c: StudyCardItem): StudyCardItem => ({
      ...c,
      deckName: deck?.name,
      deckType: deck?.deckType,
      sourceLang: deck?.sourceLang,
      targetLang: deck?.targetLang,
    });
  }, [deck?.deckType, deck?.name, deck?.sourceLang, deck?.targetLang]);

  const dueCards = useMemo(
    () => fetchedDueCards.map(enrichCard),
    [enrichCard, fetchedDueCards],
  );

  const allCards = useMemo(
    () => fetchedAllCards.map(enrichCard),
    [enrichCard, fetchedAllCards],
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <p className="text-muted-foreground">Loading study session...</p>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <h2 className="text-xl font-semibold">Deck not found</h2>
            <p className="text-muted-foreground text-sm">
              This deck does not exist or you do not have access to it.
            </p>
            <Button asChild>
              <Link href="/">Go to dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <StudySessionRunner
      title={deck.name}
      backHref={`/decks/${deckId}`}
      backLabel="Back to Deck"
      dueCards={dueCards}
      allCards={allCards}
      deckId={deckId}
      initialMode={initialMode}
      initialScope={initialScope}
    />
  );
}

export default function StudyModePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-4">
          <p className="text-muted-foreground">Loading study session...</p>
        </div>
      }
    >
      <StudyModeContent />
    </Suspense>
  );
}
