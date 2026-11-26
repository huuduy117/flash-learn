"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { StudyCard } from "@/components/study-card";
import { StudyControls } from "@/components/study-controls";
import { StudyQuizCard } from "@/components/study-quiz-card";
import { StudyTypingCard } from "@/components/study-typing-card";
import { StudyClozeCard } from "@/components/study-cloze-card";
import { AiCardAssistant } from "@/components/ai-card-assistant";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useReviewCard } from "@/hooks/use-cards";
import { getIntervalPreviews } from "@/lib/srs-preview";
import {
  buildQuizOptions,
  extractClozeExercise,
  filterCardsByScope,
} from "@/lib/study-engine";
import { speakText, stopSpeaking } from "@/lib/tts";
import type {
  ReviewRating,
  StudyCardItem,
  StudyMode,
  StudyScope,
} from "@/lib/types";
import { sessionService } from "@/services/session.service";

interface StudySessionRunnerProps {
  title: string;
  backHref: string;
  backLabel: string;
  dueCards: StudyCardItem[];
  allCards: StudyCardItem[];
  deckId?: number;
  isMultiDeck?: boolean;
  initialMode?: StudyMode;
  initialScope?: StudyScope;
}

const MODE_LABELS: Record<StudyMode, string> = {
  flashcard: "Flashcard",
  quiz: "Quiz",
  typing: "Typing",
  cloze: "Cloze",
};

export function StudySessionRunner({
  title,
  backHref,
  backLabel,
  dueCards,
  allCards,
  deckId,
  isMultiDeck = false,
  initialMode = "flashcard",
  initialScope = "due",
}: StudySessionRunnerProps) {
  const reviewMutation = useReviewCard();

  const [mode, setMode] = useState<StudyMode>(initialMode);
  const [scope, setScope] = useState<StudyScope>(
    isMultiDeck ? "due" : initialScope,
  );
  const [reversed, setReversed] = useState(false);
  const [autoPlayAudio, setAutoPlayAudio] = useState(false);

  const hardCards = useMemo(
    () => filterCardsByScope(dueCards, allCards, "cram-hard"),
    [allCards, dueCards],
  );

  const scopedCards = useMemo(
    () =>
      isMultiDeck ? dueCards : filterCardsByScope(dueCards, allCards, scope),
    [allCards, dueCards, isMultiDeck, scope],
  );

  const [cards, setCards] = useState<StudyCardItem[]>([]);
  const [initialCount, setInitialCount] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [cardKey, setCardKey] = useState(0);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [savedStreak, setSavedStreak] = useState<number | null>(null);

  const cardShownAtRef = useRef<number>(Date.now());
  const deckStatsRef = useRef<
    Record<number, { correct: number; total: number }>
  >({});

  const resetSessionWithCards = useCallback(
    (nextCards: StudyCardItem[], nextMode: StudyMode = mode) => {
      const ordered =
        nextMode === "cloze"
          ? [
              ...nextCards.filter((c) => extractClozeExercise(c) !== null),
              ...nextCards.filter((c) => extractClozeExercise(c) === null),
            ]
          : nextCards;

      setCards(ordered);
      setInitialCount(ordered.length);
      setCurrentIndex(0);
      setCorrectCount(0);
      setIsComplete(false);
      setIsFlipped(false);
      setSessionSaved(false);
      setSavedStreak(null);
      deckStatsRef.current = {};
      setCardKey((k) => k + 1);
    },
    [mode],
  );

  // Sync incoming cards when scope or underlying query data changes before session progresses
  const scopeSig = `${scope}:${scopedCards.map((c) => c.id).join(",")}`;
  const lastSigRef = useRef<string>("");

  useEffect(() => {
    if (lastSigRef.current === scopeSig) return;
    lastSigRef.current = scopeSig;
    resetSessionWithCards(scopedCards, mode);
  }, [mode, resetSessionWithCards, scopeSig, scopedCards]);

  const currentCard = cards[currentIndex];
  const isCramMode = !isMultiDeck && scope !== "due";

  useEffect(() => {
    cardShownAtRef.current = Date.now();
    stopSpeaking();
    if (
      mode === "flashcard" &&
      autoPlayAudio &&
      currentCard?.deckType === "language" &&
      currentCard.front &&
      !isComplete
    ) {
      speakText(currentCard.front, { lang: currentCard.targetLang });
    }
    return () => {
      stopSpeaking();
    };
  }, [
    autoPlayAudio,
    cardKey,
    currentCard?.deckType,
    currentCard?.front,
    currentCard?.id,
    currentCard?.targetLang,
    isComplete,
    mode,
  ]);

  const saveSessions = useCallback(
    async (finalCorrectCount: number, totalCards: number) => {
      if (isCramMode || sessionSaved || totalCards <= 0) return;
      setSessionSaved(true);

      try {
        if (!isMultiDeck && deckId) {
          const result = await sessionService.createSession({
            deckId,
            correctAnswers: finalCorrectCount,
            totalCards,
          });
          setSavedStreak(result.streak);
          return;
        }

        const entries = Object.entries(deckStatsRef.current);
        let latestStreak: number | null = null;
        for (const [dId, counts] of entries) {
          if (counts.total <= 0) continue;
          const res = await sessionService.createSession({
            deckId: Number(dId),
            correctAnswers: counts.correct,
            totalCards: counts.total,
          });
          latestStreak = res.streak;
        }
        if (latestStreak !== null) {
          setSavedStreak(latestStreak);
        }
      } catch (error) {
        console.error("[Study] Failed to save session:", error);
      }
    },
    [deckId, isCramMode, isMultiDeck, sessionSaved],
  );

  const recordCardStat = useCallback(
    (card: StudyCardItem, wasCorrect: boolean) => {
      const numericDeckId = Number(card.deckId);
      if (!Number.isFinite(numericDeckId) || numericDeckId <= 0) return;
      const existing = deckStatsRef.current[numericDeckId] ?? {
        correct: 0,
        total: 0,
      };
      deckStatsRef.current[numericDeckId] = {
        correct: existing.correct + (wasCorrect ? 1 : 0),
        total: existing.total + 1,
      };
    },
    [],
  );

  const submitSrsReview = useCallback(
    (rating: ReviewRating) => {
      if (isCramMode || !currentCard?.id) return;
      const responseTimeMs = Math.max(0, Date.now() - cardShownAtRef.current);
      reviewMutation.mutate({
        id: Number(currentCard.id),
        rating,
        responseTimeMs,
      });
    },
    [currentCard?.id, isCramMode, reviewMutation],
  );

  const advanceCard = useCallback(
    (wasCorrect: boolean) => {
      if (currentCard) {
        recordCardStat(currentCard, wasCorrect);
      }

      const nextCorrect = wasCorrect ? correctCount + 1 : correctCount;
      if (wasCorrect) {
        setCorrectCount(nextCorrect);
      }

      setIsFlipped(false);

      if (currentIndex + 1 >= cards.length) {
        saveSessions(nextCorrect, initialCount);
        setIsComplete(true);
      } else {
        setCurrentIndex((i) => i + 1);
        setCardKey((k) => k + 1);
      }
    },
    [
      cards.length,
      correctCount,
      currentCard,
      currentIndex,
      initialCount,
      recordCardStat,
      saveSessions,
    ],
  );

  const requeueCurrentCard = useCallback(() => {
    setIsFlipped(false);
    setCards((prev) => {
      if (prev.length <= 1) return prev;
      const next = [...prev];
      const [card] = next.splice(currentIndex, 1);
      if (card) next.push(card);
      return next;
    });
    setCardKey((k) => k + 1);
  }, [currentIndex]);

  const handleAgain = useCallback(() => {
    submitSrsReview("again");
    requeueCurrentCard();
  }, [requeueCurrentCard, submitSrsReview]);

  const handleHard = useCallback(() => {
    submitSrsReview("hard");
    advanceCard(true);
  }, [advanceCard, submitSrsReview]);

  const handleGood = useCallback(() => {
    submitSrsReview("good");
    advanceCard(true);
  }, [advanceCard, submitSrsReview]);

  const handleEasy = useCallback(() => {
    submitSrsReview("easy");
    advanceCard(true);
  }, [advanceCard, submitSrsReview]);

  const handleActiveRecallComplete = useCallback(
    ({ correct, rating }: { correct: boolean; rating: ReviewRating }) => {
      submitSrsReview(rating);
      if (!correct && rating === "again" && cards.length > 1) {
        requeueCurrentCard();
      } else {
        advanceCard(correct);
      }
    },
    [advanceCard, cards.length, requeueCurrentCard, submitSrsReview],
  );

  const handleModeChange = (nextMode: StudyMode) => {
    setMode(nextMode);
    setIsFlipped(false);
    if (nextMode === "cloze") {
      setReversed(false);
    }
  };

  const handleScopeChange = (nextScope: StudyScope) => {
    setScope(nextScope);
  };

  // Global keyboard shortcuts only for Flashcard mode (other modes manage their own keys)
  useEffect(() => {
    if (mode !== "flashcard" || isComplete || !currentCard) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.tagName === "BUTTON" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
        return;
      }

      if ((e.key === "r" || e.key === "R") && currentCard.deckType === "language") {
        e.preventDefault();
        speakText(currentCard.front, { lang: currentCard.targetLang });
        return;
      }

      if (!isFlipped) return;

      if (e.key === "1") {
        e.preventDefault();
        handleAgain();
      } else if (e.key === "2") {
        e.preventDefault();
        handleHard();
      } else if (e.key === "3") {
        e.preventDefault();
        handleGood();
      } else if (e.key === "4") {
        e.preventDefault();
        handleEasy();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentCard,
    handleAgain,
    handleEasy,
    handleGood,
    handleHard,
    isComplete,
    isFlipped,
    mode,
  ]);

  const quizOptions = useMemo(() => {
    if (!currentCard || mode !== "quiz") return [];
    const pool = allCards.length > 0 ? allCards : cards;
    return buildQuizOptions(currentCard, pool, reversed);
  }, [allCards, cards, currentCard, mode, reversed]);

  const clozeExercise = useMemo(() => {
    if (!currentCard || mode !== "cloze") return null;
    return extractClozeExercise(currentCard);
  }, [currentCard, mode]);

  const clozeCapableCount = useMemo(
    () => cards.filter((c) => extractClozeExercise(c) !== null).length,
    [cards],
  );

  if (initialCount === 0 || !currentCard) {
    const hasAnyCards = allCards.length > 0;
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            {hasAnyCards && scope === "due" && (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-green-500/10">
                <CheckCircle2 className="h-6 w-6 text-green-500" />
              </div>
            )}
            <h2 className="text-xl font-semibold">
              {!hasAnyCards
                ? "No cards to study"
                : scope === "cram-hard"
                  ? "No hard cards right now"
                  : "All caught up"}
            </h2>
            <p className="text-muted-foreground text-sm">
              {!hasAnyCards
                ? "Add some flashcards first to start studying"
                : scope === "cram-hard"
                  ? "No hard or relearning cards in this deck"
                  : "No cards due for review right now"}
            </p>
            <div className="flex flex-col gap-2">
              {!isMultiDeck && hasAnyCards && scope !== "cram-all" && (
                <Button
                  onClick={() => handleScopeChange("cram-all")}
                  className="rounded-xl"
                >
                  Practice All ({allCards.length} cards · Cram Mode)
                </Button>
              )}
              {!isMultiDeck && hardCards.length > 0 && scope !== "cram-hard" && (
                <Button
                  variant="outline"
                  onClick={() => handleScopeChange("cram-hard")}
                  className="rounded-xl"
                >
                  Drill Hard Cards ({hardCards.length})
                </Button>
              )}
              <Button variant="outline" asChild className="rounded-xl">
                <Link href={backHref}>{backLabel}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isComplete) {
    const percentage = Math.round((correctCount / initialCount) * 100);

    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <Trophy className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-2xl font-medium">
              {isCramMode ? "Practice complete" : "Session complete"}
            </CardTitle>
            <CardDescription>
              {isCramMode
                ? "Cram session finished (SRS schedule unchanged)"
                : "Queue review finished"}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-6">
            <div className="space-y-2">
              <p className="text-4xl font-medium tabular-nums text-[var(--ink-accent)]">
                {percentage}%
              </p>
              <p className="text-sm tabular-nums text-muted-foreground">
                {correctCount} of {initialCount} cards answered well
              </p>
              {savedStreak !== null && !isCramMode && (
                <p className="font-mono text-xs tabular-nums text-[var(--ink-accent)]">
                  {savedStreak} day streak
                </p>
              )}
            </div>
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => resetSessionWithCards(scopedCards, mode)}
                className="rounded-xl"
              >
                <RotateCcw className="mr-2 h-4 w-4" />
                Study Again
              </Button>
              <Button variant="outline" asChild className="rounded-xl">
                <Link href={backHref}>{backLabel}</Link>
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

  const progress =
    initialCount > 0 ? (currentIndex / initialCount) * 100 : 0;
  const intervals = getIntervalPreviews(currentCard);
  const isLanguageCard = currentCard.deckType === "language";

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl p-4 md:p-6 lg:p-8">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" asChild>
              <Link href={backHref}>
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">{backLabel}</span>
              </Link>
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-medium text-foreground truncate">
                  {title}
                </h1>
                {isCramMode && (
                  <Badge
                    variant="secondary"
                    className="border border-border bg-muted text-foreground shrink-0"
                  >
                    Practice mode
                  </Badge>
                )}
              </div>
              <p className="font-mono text-xs tabular-nums text-muted-foreground">
                Card {currentIndex + 1} of {cards.length}
                {isMultiDeck && currentCard.deckName
                  ? ` · ${currentCard.deckName}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mode !== "cloze" && (
              <Button
                type="button"
                variant={reversed ? "secondary" : "outline"}
                size="sm"
                className="rounded-xl gap-1.5"
                onClick={() => {
                  setReversed((r) => !r);
                  setIsFlipped(false);
                }}
                title="Swap Front and Back"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {reversed ? "Back → Front" : "Front → Back"}
                </span>
              </Button>
            )}

            {isLanguageCard && mode === "flashcard" && (
              <Button
                type="button"
                variant={autoPlayAudio ? "secondary" : "outline"}
                size="sm"
                className="rounded-xl gap-1.5"
                onClick={() => setAutoPlayAudio((v) => !v)}
                title="Toggle auto-play audio (shortcut: R to replay)"
              >
                {autoPlayAudio ? (
                  <Volume2 className="h-4 w-4 text-primary" />
                ) : (
                  <VolumeX className="h-4 w-4 text-muted-foreground" />
                )}
                <span className="hidden sm:inline">
                  Auto-audio: {autoPlayAudio ? "On" : "Off"}
                </span>
              </Button>
            )}
          </div>
        </div>

        {/* Mode & Scope Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/60 p-1">
            {(["flashcard", "quiz", "typing", "cloze"] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={mode === m ? "default" : "ghost"}
                className="h-7 rounded-lg px-3 text-xs"
                onClick={() => handleModeChange(m)}
              >
                {MODE_LABELS[m]}
                {m === "cloze" && clozeCapableCount > 0
                  ? ` (${clozeCapableCount})`
                  : ""}
              </Button>
            ))}
          </div>

          {!isMultiDeck && (
            <div className="flex flex-wrap items-center gap-1 rounded-xl bg-muted/60 p-1">
              <Button
                type="button"
                size="sm"
                variant={scope === "due" ? "default" : "ghost"}
                className="h-7 rounded-lg px-2.5 text-xs"
                onClick={() => handleScopeChange("due")}
              >
                Due ({dueCards.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={scope === "cram-all" ? "default" : "ghost"}
                className="h-7 rounded-lg px-2.5 text-xs"
                onClick={() => handleScopeChange("cram-all")}
              >
                Cram All ({allCards.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={scope === "cram-hard" ? "default" : "ghost"}
                className="h-7 rounded-lg px-2.5 text-xs"
                onClick={() => handleScopeChange("cram-hard")}
              >
                Hard ({hardCards.length})
              </Button>
            </div>
          )}
        </div>

        <div className="mb-8">
          <Progress value={progress} className="h-2" />
        </div>

        {/* Active Study Mode Surface */}
        {mode === "flashcard" && (
          <>
            <div className="mb-8">
              <StudyCard
                key={cardKey}
                card={currentCard}
                deckType={currentCard.deckType}
                targetLang={currentCard.targetLang}
                sourceLang={currentCard.sourceLang}
                reversed={reversed}
                isFlipped={isFlipped}
                onFlip={() => setIsFlipped((prev) => !prev)}
              />
            </div>

            <div className="mt-8">
              <p className="mb-4 flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                {isFlipped ? (
                  <>
                    <span>Rate recall:</span>
                    <kbd className="keycap">1–4</kbd>
                    {isLanguageCard && (
                      <>
                        <span className="mx-1">·</span>
                        <kbd className="keycap">R</kbd>
                        <span>audio</span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span>Press</span>
                    <kbd className="keycap">Space</kbd>
                    <span>to flip</span>
                    {isLanguageCard && (
                      <>
                        <span className="mx-1">·</span>
                        <kbd className="keycap">R</kbd>
                        <span>audio</span>
                      </>
                    )}
                  </>
                )}
              </p>
              <StudyControls
                onAgain={handleAgain}
                onHard={handleHard}
                onGood={handleGood}
                onEasy={handleEasy}
                intervals={intervals}
              />
            </div>
          </>
        )}

        {mode === "quiz" && (
          <StudyQuizCard
            key={`quiz-${cardKey}`}
            card={currentCard}
            options={quizOptions}
            reversed={reversed}
            onComplete={handleActiveRecallComplete}
            onSwitchToTyping={() => handleModeChange("typing")}
          />
        )}

        {mode === "typing" && (
          <StudyTypingCard
            key={`typing-${cardKey}`}
            card={currentCard}
            reversed={reversed}
            onComplete={handleActiveRecallComplete}
          />
        )}

        {mode === "cloze" &&
          (clozeExercise ? (
            <StudyClozeCard
              key={`cloze-${cardKey}`}
              card={currentCard}
              exercise={clozeExercise}
              onComplete={handleActiveRecallComplete}
            />
          ) : (
            <Card className="mx-auto w-full max-w-xl">
              <CardContent className="p-8 text-center space-y-4">
                <p className="text-lg font-medium text-foreground">
                  This card doesn&apos;t have Cloze syntax or a matching example sentence
                </p>
                <p className="text-sm text-muted-foreground">
                  Add <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{"{{c1::answer}}"}</code>{" "}
                  or an example sentence containing the word to use Cloze mode on this card.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    onClick={() => handleModeChange("typing")}
                    className="rounded-xl"
                  >
                    Switch to Typing Mode
                  </Button>
                  {cards.length > 1 && (
                    <Button
                      variant="outline"
                      onClick={() => advanceCard(true)}
                      className="rounded-xl"
                    >
                      Skip Card
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}

        {currentCard?.id && (
          <AiCardAssistant
            cardId={Number(currentCard.id)}
            deckType={currentCard.deckType}
          />
        )}
      </div>
    </div>
  );
}
