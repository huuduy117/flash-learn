"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MessageSquare,
  PenLine,
  Plus,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { SpeakButton } from "@/components/speak-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/auth-context";
import { useCreateCard, useDeckCards } from "@/hooks/use-cards";
import { useDeck } from "@/hooks/use-deck";
import { useToast } from "@/hooks/use-toast";
import { aiService } from "@/services/ai.service";
import type {
  AiCoachMode,
  AiCoachResponse,
  AiRoleplayMessage,
  AiRoleplaySuggestedCard,
} from "@/lib/types";

type CoachTab = "sentence" | "feynman" | "roleplay";

const LANGUAGE_SCENARIOS = [
  "Ordering at a cafe",
  "Daily small talk with a colleague",
  "Asking for directions while traveling",
  "Job interview warm-up",
];

const KNOWLEDGE_SCENARIOS = [
  "Explain to a junior teammate",
  "Technical interview deep-dive",
  "Debugging a real-world trade-off",
];

export default function DeckCoachPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { isAuthenticated, isInitializing } = useAuth();
  const deckId = Number(params.id);

  const { data: deck, isLoading: isDeckLoading } = useDeck(deckId);
  const { data: cards = [], isLoading: isCardsLoading } = useDeckCards(deckId);
  const createCardMutation = useCreateCard();

  const [tabInitialized, setTabInitialized] = useState(false);
  const [activeTab, setActiveTab] = useState<CoachTab>("feynman");

  // Sentence / Feynman Coach state
  const [cardIndex, setCardIndex] = useState(0);
  const [userResponse, setUserResponse] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachResult, setCoachResult] = useState<AiCoachResponse | null>(null);

  // Mini Roleplay state
  const [scenario, setScenario] = useState("");
  const [messages, setMessages] = useState<AiRoleplayMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [roleplayLoading, setRoleplayLoading] = useState(false);
  const [suggestedCards, setSuggestedCards] = useState<
    AiRoleplaySuggestedCard[]
  >([]);
  const [savedCardFronts, setSavedCardFronts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  useEffect(() => {
    if (deck && !tabInitialized) {
      setActiveTab(deck.deckType === "language" ? "sentence" : "feynman");
      setTabInitialized(true);
    }
  }, [deck, tabInitialized]);

  const currentCard = cards[cardIndex] ?? null;
  const isLanguage = deck?.deckType === "language";

  const scenarioChips = useMemo(
    () => (isLanguage ? LANGUAGE_SCENARIOS : KNOWLEDGE_SCENARIOS),
    [isLanguage],
  );

  const selectCardAt = (nextIndex: number) => {
    if (cards.length === 0) return;
    const wrapped = (nextIndex + cards.length) % cards.length;
    setCardIndex(wrapped);
    setUserResponse("");
    setCoachResult(null);
  };

  const selectRandomCard = () => {
    if (cards.length <= 1) return;
    let next = Math.floor(Math.random() * cards.length);
    if (next === cardIndex) {
      next = (cardIndex + 1) % cards.length;
    }
    selectCardAt(next);
  };

  const handleEvaluate = async (mode: AiCoachMode) => {
    if (!currentCard || userResponse.trim().length < 3) return;
    setCoachLoading(true);
    try {
      const res = await aiService.evaluateCoach({
        cardId: Number(currentCard.id),
        mode,
        userResponse: userResponse.trim(),
      });
      setCoachResult(res);
    } catch (err: any) {
      toast({
        title: "Coach error",
        description: err?.message || "Failed to evaluate response",
        variant: "destructive",
      });
    } finally {
      setCoachLoading(false);
    }
  };

  const handleRoleplayStartOrSend = async (
    nextMessages: AiRoleplayMessage[],
  ) => {
    setRoleplayLoading(true);
    try {
      const res = await aiService.roleplayTurn({
        deckId,
        scenario: scenario.trim() || undefined,
        messages: nextMessages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });

      const assistantTurn: AiRoleplayMessage = {
        role: "assistant",
        content: res.reply,
        translation: res.translation,
        feedback: res.feedback,
      };

      setMessages([...nextMessages, assistantTurn]);
      if (res.suggestedCards?.length) {
        setSuggestedCards(res.suggestedCards);
      }
    } catch (err: any) {
      toast({
        title: "Roleplay error",
        description: err?.message || "Could not get AI partner response",
        variant: "destructive",
      });
    } finally {
      setRoleplayLoading(false);
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim() || roleplayLoading) return;
    const userTurn: AiRoleplayMessage = {
      role: "user",
      content: chatInput.trim(),
    };
    const next = [...messages, userTurn];
    setMessages(next);
    setChatInput("");
    await handleRoleplayStartOrSend(next);
  };

  const handleSaveSuggestedCard = async (item: AiRoleplaySuggestedCard) => {
    try {
      await createCardMutation.mutateAsync({
        deckId,
        front: item.front,
        back: item.back,
        cardType: isLanguage ? "vocabulary" : "concept",
        metadata: {
          ...(item.phonetic ? { phonetic: item.phonetic } : {}),
          ...(item.exampleSentence
            ? { examples: [{ sentence: item.exampleSentence }] }
            : {}),
        },
      });
      setSavedCardFronts((prev) => ({ ...prev, [item.front]: true }));
      toast({
        title: "Saved to deck",
        description: `"${item.front}" added to ${deck?.name || "deck"}.`,
      });
    } catch (err: any) {
      toast({
        title: "Save failed",
        description: err?.message || "Could not save card",
        variant: "destructive",
      });
    }
  };

  if (isInitializing || isDeckLoading || isCardsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 p-6 flex items-center justify-center min-h-[60vh]">
          <p className="text-muted-foreground">Loading AI Coach...</p>
        </main>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 p-6 text-center space-y-4">
          <h1 className="text-2xl font-bold">Deck not found</h1>
          <Button asChild>
            <Link href="/decks">Back to decks</Link>
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      <main className="md:ml-60">
        <div className="mx-auto max-w-4xl p-4 md:p-6 lg:p-8 space-y-6">
          {/* Top header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Button variant="ghost" size="icon" asChild>
                <Link href={`/decks/${deckId}`}>
                  <ArrowLeft className="h-5 w-5" />
                  <span className="sr-only">Back to deck</span>
                </Link>
              </Button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold truncate flex items-center gap-2">
                    <Bot className="h-6 w-6 text-primary shrink-0" />
                    AI Practice Coach
                  </h1>
                  <Badge variant="outline">
                    {isLanguage ? "Language" : "Knowledge"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground truncate">
                  Deck: {deck.name} ({cards.length} cards)
                </p>
              </div>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant={activeTab === "sentence" ? "default" : "outline"}
              className="rounded-xl gap-1.5"
              onClick={() => {
                setActiveTab("sentence");
                setCoachResult(null);
              }}
            >
              <PenLine className="h-4 w-4" />
              Sentence Builder
            </Button>
            <Button
              type="button"
              variant={activeTab === "feynman" ? "default" : "outline"}
              className="rounded-xl gap-1.5"
              onClick={() => {
                setActiveTab("feynman");
                setCoachResult(null);
              }}
            >
              <Sparkles className="h-4 w-4" />
              Feynman Check
            </Button>
            <Button
              type="button"
              variant={activeTab === "roleplay" ? "default" : "outline"}
              className="rounded-xl gap-1.5"
              onClick={() => setActiveTab("roleplay")}
            >
              <MessageSquare className="h-4 w-4" />
              Mini Roleplay
            </Button>
          </div>

          {/* Sentence / Feynman Practice */}
          {(activeTab === "sentence" || activeTab === "feynman") && (
            <div className="space-y-4">
              {!currentCard ? (
                <Card>
                  <CardContent className="p-8 text-center space-y-3">
                    <p className="text-muted-foreground">
                      Add at least 1 card to this deck to practice with AI Coach.
                    </p>
                    <Button asChild className="rounded-xl">
                      <Link href={`/decks/${deckId}`}>Go to Deck</Link>
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <>
                  <Card>
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <CardDescription>
                            Card {cardIndex + 1} of {cards.length}
                          </CardDescription>
                          <CardTitle className="text-xl mt-1 flex flex-wrap items-center gap-2">
                            <span>{currentCard.front}</span>
                            {isLanguage && (
                              <SpeakButton
                                text={currentCard.front}
                                lang={deck.targetLang}
                                size="sm"
                              />
                            )}
                          </CardTitle>
                          {currentCard.metadata?.phonetic && (
                            <p className="text-xs font-mono text-muted-foreground mt-1">
                              {currentCard.metadata.phonetic}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            onClick={() => selectCardAt(cardIndex - 1)}
                            disabled={cards.length <= 1}
                            aria-label="Previous card"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            onClick={selectRandomCard}
                            disabled={cards.length <= 1}
                            aria-label="Random card"
                          >
                            <Shuffle className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            onClick={() => selectCardAt(cardIndex + 1)}
                            disabled={cards.length <= 1}
                            aria-label="Next card"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {activeTab === "sentence" && (
                        <div className="rounded-xl bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
                          Meaning:{" "}
                          <span className="font-medium text-foreground">
                            {currentCard.back}
                          </span>
                        </div>
                      )}

                      <div className="space-y-2">
                        <Label htmlFor="coach-response-input">
                          {activeTab === "sentence"
                            ? `Write a natural sentence using "${currentCard.front}"`
                            : `Explain "${currentCard.front}" in simple words without looking at the back`}
                        </Label>
                        <Textarea
                          id="coach-response-input"
                          value={userResponse}
                          onChange={(e) => setUserResponse(e.target.value)}
                          placeholder={
                            activeTab === "sentence"
                              ? "Type your sentence here..."
                              : "Explain how it works and why it matters as if teaching a beginner..."
                          }
                          className="min-h-[110px]"
                          disabled={coachLoading}
                        />
                      </div>

                      <Button
                        type="button"
                        className="rounded-xl"
                        disabled={
                          coachLoading || userResponse.trim().length < 3
                        }
                        onClick={() => handleEvaluate(activeTab)}
                      >
                        {coachLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Reviewing...
                          </>
                        ) : (
                          <>
                            <Sparkles className="mr-2 h-4 w-4" />
                            Get AI Feedback
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>

                  {coachResult && (
                    <Card className="border-primary/30 bg-primary/5">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-lg">
                            Coach Evaluation
                          </CardTitle>
                          <Badge
                            variant="secondary"
                            className={
                              coachResult.verdict === "excellent"
                                ? "bg-green-500/15 text-green-700 dark:text-green-300"
                                : coachResult.verdict === "good"
                                  ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            }
                          >
                            Score: {coachResult.score}/100 ·{" "}
                            {coachResult.verdict.replace("_", " ")}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 text-sm">
                        {coachResult.correctedOrIdeal && (
                          <div className="rounded-xl bg-background p-3 border border-border">
                            <p className="text-xs font-medium text-muted-foreground mb-1">
                              {coachResult.mode === "sentence"
                                ? "Natural version"
                                : "Ideal reference explanation"}
                            </p>
                            <p className="text-foreground">
                              {coachResult.correctedOrIdeal}
                            </p>
                          </div>
                        )}

                        {coachResult.strengths.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-[var(--semantic-positive)] mb-1">
                              Strengths
                            </p>
                            <ul className="list-disc pl-5 space-y-1">
                              {coachResult.strengths.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {coachResult.improvements.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-[var(--ink-accent)] mb-1">
                              Areas to improve
                            </p>
                            <ul className="list-disc pl-5 space-y-1">
                              {coachResult.improvements.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {coachResult.tips.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-muted-foreground mb-1">
                              Study tips
                            </p>
                            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
                              {coachResult.tips.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )}
                </>
              )}
            </div>
          )}

          {/* Mini Roleplay */}
          {activeTab === "roleplay" && (
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">
                    {isLanguage
                      ? "Conversational Roleplay"
                      : "Socratic Practice Dialogue"}
                  </CardTitle>
                  <CardDescription>
                    Practice your deck in real context and save useful phrases or concepts directly back to your deck.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Input
                      value={scenario}
                      onChange={(e) => setScenario(e.target.value)}
                      placeholder={
                        isLanguage
                          ? "Scenario (e.g., Ordering coffee in Tokyo)..."
                          : "Scenario (e.g., Technical interview about this deck)..."
                      }
                      className="flex-1 min-w-[220px]"
                      disabled={roleplayLoading}
                    />
                    <Button
                      type="button"
                      className="rounded-xl"
                      disabled={roleplayLoading}
                      onClick={() => {
                        setMessages([]);
                        setSuggestedCards([]);
                        handleRoleplayStartOrSend([]);
                      }}
                    >
                      {messages.length > 0 ? (
                        <>
                          <RotateCcw className="mr-1.5 h-4 w-4" />
                          Restart
                        </>
                      ) : (
                        <>
                          <MessageSquare className="mr-1.5 h-4 w-4" />
                          Start Roleplay
                        </>
                      )}
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {scenarioChips.map((chip) => (
                      <Button
                        key={chip}
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-full text-xs"
                        onClick={() => setScenario(chip)}
                      >
                        {chip}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Conversation Box */}
              <Card>
                <CardContent className="p-4 space-y-4">
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {messages.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        Pick a scenario above and click &quot;Start Roleplay&quot; to begin.
                      </p>
                    ) : (
                      messages.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`flex flex-col ${
                            msg.role === "user" ? "items-end" : "items-start"
                          }`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm space-y-1.5 ${
                              msg.role === "user"
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="leading-relaxed whitespace-pre-line">
                                {msg.content}
                              </p>
                              {msg.role === "assistant" && isLanguage && (
                                <SpeakButton
                                  text={msg.content}
                                  lang={deck.targetLang}
                                  size="sm"
                                />
                              )}
                            </div>
                            {msg.translation && (
                              <p className="text-xs opacity-80 border-t border-current/15 pt-1">
                                Translation: {msg.translation}
                              </p>
                            )}
                            {msg.feedback && (
                              <p className="text-xs text-emerald-700 dark:text-emerald-300 border-t border-current/15 pt-1">
                                Coach tip: {msg.feedback}
                              </p>
                            )}
                          </div>
                        </div>
                      ))
                    )}

                    {roleplayLoading && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span>AI partner is typing...</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 border-t border-border pt-3">
                    <Input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendChat();
                        }
                      }}
                      placeholder="Reply to continue the conversation..."
                      disabled={roleplayLoading}
                    />
                    <Button
                      type="button"
                      className="rounded-xl shrink-0"
                      disabled={!chatInput.trim() || roleplayLoading}
                      onClick={handleSendChat}
                    >
                      <Send className="h-4 w-4" />
                      <span className="sr-only">Send reply</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Suggested Vocabulary / Concept Cards */}
              {suggestedCards.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Suggested Cards From This Dialogue
                    </CardTitle>
                    <CardDescription>
                      Save any useful term or concept directly into {deck.name}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-2.5 sm:grid-cols-2">
                    {suggestedCards.map((item, i) => {
                      const alreadySaved = Boolean(savedCardFronts[item.front]);
                      return (
                        <div
                          key={i}
                          className="rounded-xl border border-border p-3 flex flex-col justify-between gap-2"
                        >
                          <div>
                            <p className="font-medium text-sm">{item.front}</p>
                            {item.phonetic && (
                              <p className="text-xs font-mono text-muted-foreground">
                                {item.phonetic}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              {item.back}
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={alreadySaved ? "secondary" : "outline"}
                            className="h-8 rounded-lg text-xs w-full"
                            disabled={alreadySaved || createCardMutation.isPending}
                            onClick={() => handleSaveSuggestedCard(item)}
                          >
                            {alreadySaved ? (
                              <>
                                <Check className="mr-1 h-3.5 w-3.5 text-green-600" />
                                Saved to Deck
                              </>
                            ) : (
                              <>
                                <Plus className="mr-1 h-3.5 w-3.5" />
                                Save to Deck
                              </>
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
