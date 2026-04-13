"use client";

import { useState, useCallback, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Trophy, RotateCcw } from "lucide-react";
import { StudyCard } from "@/components/study-card";
import { StudyControls } from "@/components/study-controls";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { deckService } from "@/services/deck.service";
import { cardService } from "@/services/card.service";
import { sessionService } from "@/services/session.service";
import { useAuth } from "@/context/auth-context";
import type { Flashcard } from "@/lib/types";
import { Deck } from "@/lib/types";

export default function StudyModePage() {
  const params = useParams();
  const router = useRouter();
  const { user, isAuthenticated, isInitializing } = useAuth();
  const deckId = params.id as string;

  const [deck, setDeck] = useState<Deck | null>(null);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [initialCards, setInitialCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [savedStreak, setSavedStreak] = useState<number | null>(null);

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
      return;
    }

    if (isInitializing) {
      return;
    }

    const loadData = async () => {
      try {
        const [deckData, cardsData] = await Promise.all([
          deckService.getDeck(Number(deckId)),
          cardService.getCards(Number(deckId)),
        ]);
        setDeck(deckData);
        setCards(cardsData);
        setInitialCards(cardsData);
      } catch (error) {
        console.error("Failed to load study data:", error);
        setDeck(null);
        setCards([]);
        setInitialCards([]);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [deckId, isAuthenticated, isInitializing, router]);

  /**
   * Save the session once when isComplete becomes true.
   * This is called inside handleNext when the last card is answered.
   */
  const saveSession = useCallback(
    async (finalCorrectCount: number, totalCards: number) => {
      if (sessionSaved) return; // Guard: only save once
      setSessionSaved(true);

      try {
        const result = await sessionService.createSession({
          deckId: Number(deckId),
          correctAnswers: finalCorrectCount,
          totalCards,
        });
        setSavedStreak(result.streak);
        console.log(
          `[Study] Session saved. streak=${result.streak} correct=${finalCorrectCount}/${totalCards}`,
        );
      } catch (error) {
        // Non-fatal: completion screen still shows even if save fails
        console.error("[Study] Failed to save session:", error);
      }
    },
    [deckId, sessionSaved],
  );

  const currentCard = cards[currentIndex];
  const progress =
    initialCards.length > 0 ? (currentIndex / initialCards.length) * 100 : 0;

  const handleNext = useCallback(
    (wasCorrect: boolean) => {
      const newCorrectCount = wasCorrect ? correctCount + 1 : correctCount;
      if (wasCorrect) {
        setCorrectCount(newCorrectCount);
      }

      if (currentIndex + 1 >= cards.length) {
        // Last card — save session before showing the completion screen
        saveSession(newCorrectCount, initialCards.length);
        setIsComplete(true);
      } else {
        setCurrentIndex((i) => i + 1);
        setCardKey((k) => k + 1);
      }
    },
    [currentIndex, cards.length, correctCount, initialCards.length, saveSession],
  );

  const handleAgain = async () => {
    if (currentCard?.id) {
      try {
        await cardService.reviewCard(Number(currentCard.id), "hard");
      } catch (error) {
        console.error("Failed to record review:", error);
      }
    }

    const newCards = [...cards];
    const card = newCards.splice(currentIndex, 1)[0];
    newCards.push(card);
    setCards(newCards);
    setCardKey((k) => k + 1);
  };

  const handleGood = async () => {
    if (currentCard?.id) {
      try {
        await cardService.reviewCard(Number(currentCard.id), "medium");
      } catch (error) {
        console.error("Failed to record review:", error);
      }
    }
    handleNext(true);
  };

  const handleEasy = async () => {
    if (currentCard?.id) {
      try {
        await cardService.reviewCard(Number(currentCard.id), "easy");
      } catch (error) {
        console.error("Failed to record review:", error);
      }
    }
    handleNext(true);
  };

  const handleRestart = () => {
    setCards([...initialCards]);
    setCurrentIndex(0);
    setCorrectCount(0);
    setIsComplete(false);
    setSessionSaved(false); // Allow saving the next completed session
    setSavedStreak(null);
    setCardKey((k) => k + 1);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <p className="text-muted-foreground">Loading study session...</p>
      </div>
    );
  }

  if (!deck || initialCards.length === 0) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center">
            <h2 className="text-xl font-semibold mb-2">
              {!deck ? "Deck not found" : "No cards to study"}
            </h2>
            <p className="text-muted-foreground mb-4">
              {!deck
                ? "This deck does not exist."
                : "Add some flashcards to this deck first."}
            </p>
            <Button asChild>
              <Link href={deck ? `/decks/${deckId}` : "/"}>
                {deck ? "Go to deck" : "Go to dashboard"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isComplete) {
    const percentage = Math.round((correctCount / initialCards.length) * 100);

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Trophy className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl">Session Complete!</CardTitle>
            <CardDescription>
              You&apos;ve finished studying this deck
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="space-y-2">
              <p className="text-4xl font-bold text-primary">{percentage}%</p>
              <p className="text-muted-foreground">
                {correctCount} of {initialCards.length} cards correct
              </p>
              {savedStreak !== null && (
                <p className="text-sm font-medium text-orange-500">
                  🔥 {savedStreak} day streak!
                </p>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <Button onClick={handleRestart} className="rounded-xl">
                <RotateCcw className="mr-2 h-4 w-4" />
                Study Again
              </Button>
              <Button variant="outline" asChild className="rounded-xl">
                <Link href={`/decks/${deckId}`}>Back to Deck</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link href="/">Go to Dashboard</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl p-4 md:p-6 lg:p-8">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
              <Link href={`/decks/${deckId}`}>
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Back to deck</span>
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-semibold text-foreground">
                {deck.name}
              </h1>
              <p className="text-sm text-muted-foreground">
                Card {currentIndex + 1} of {cards.length}
              </p>
            </div>
          </div>
        </div>

        <div className="mb-8">
          <Progress value={progress} className="h-2" />
        </div>

        <div className="mb-8">
          <StudyCard key={cardKey} card={currentCard} />
        </div>

        <div className="mt-8">
          <p className="text-center text-sm text-muted-foreground mb-4">
            How well did you know this?
          </p>
          <StudyControls
            onAgain={handleAgain}
            onGood={handleGood}
            onEasy={handleEasy}
          />
        </div>
      </div>
    </div>
  );
}
