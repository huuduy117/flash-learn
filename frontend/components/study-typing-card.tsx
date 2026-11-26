"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, Headphones, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichContent } from "@/components/rich-content";
import { SpeakButton } from "@/components/speak-button";
import {
  evaluateTypedAnswer,
  type TypedAnswerEvaluation,
} from "@/lib/study-engine";
import { speakText } from "@/lib/tts";
import type { ReviewRating, StudyCardItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StudyTypingCardProps {
  card: StudyCardItem;
  reversed?: boolean;
  onComplete: (result: { correct: boolean; rating: ReviewRating }) => void;
}

export function StudyTypingCard({
  card,
  reversed = false,
  onComplete,
}: StudyTypingCardProps) {
  const isLanguage = card.deckType === "language";
  const [dictationMode, setDictationMode] = useState(false);
  const [input, setInput] = useState("");
  const [evaluation, setEvaluation] = useState<TypedAnswerEvaluation | null>(
    null,
  );
  const [overridden, setOverridden] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const isDictation = isLanguage && dictationMode;
  const promptText = reversed ? card.back : card.front;
  const expectedText = isDictation
    ? card.front
    : reversed
      ? card.front
      : card.back;

  useEffect(() => {
    setInput("");
    setEvaluation(null);
    setOverridden(false);
    inputRef.current?.focus();
  }, [card.id, dictationMode, reversed]);

  useEffect(() => {
    if (isDictation && card.front) {
      speakText(card.front, { lang: card.targetLang });
    }
  }, [isDictation, card.id, card.front, card.targetLang]);

  const handleContinue = useCallback(() => {
    if (!evaluation) return;
    if (overridden || evaluation.status === "exact") {
      onComplete({ correct: true, rating: "good" });
    } else if (evaluation.status === "close") {
      onComplete({ correct: true, rating: "hard" });
    } else {
      onComplete({ correct: false, rating: "again" });
    }
  }, [evaluation, onComplete, overridden]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (evaluation) {
      handleContinue();
      return;
    }
    if (!input.trim()) return;
    setEvaluation(evaluateTypedAnswer(input, expectedText));
  };

  useEffect(() => {
    if (!evaluation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.tagName === "INPUT" || target?.tagName === "BUTTON") return;
      if (e.key === "Enter") {
        e.preventDefault();
        handleContinue();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [evaluation, handleContinue]);

  return (
    <Card className="mx-auto w-full max-w-xl shadow-md">
      <CardContent className="p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="outline" className="text-xs">
            {isDictation
              ? "Dictation (Listen & Type)"
              : `Typing${reversed ? " · Reversed" : ""}`}
          </Badge>

          {isLanguage && (
            <Button
              type="button"
              variant={dictationMode ? "secondary" : "outline"}
              size="sm"
              className="h-7 rounded-lg text-xs gap-1.5"
              onClick={() => setDictationMode((v) => !v)}
            >
              <Headphones className="h-3.5 w-3.5" />
              {dictationMode ? "Dictation: On" : "Dictation Mode"}
            </Button>
          )}
        </div>

        <div className="rounded-xl bg-muted/40 p-5 text-center space-y-3">
          {isDictation ? (
            <div className="flex flex-col items-center gap-3">
              <p className="text-sm text-muted-foreground">
                Listen carefully and type the word or phrase you hear
              </p>
              <SpeakButton
                text={card.front}
                lang={card.targetLang}
                showSlowToggle
              />
            </div>
          ) : (
            <>
              <RichContent
                content={promptText}
                clozeMode="raw"
                className="text-xl font-medium text-foreground"
              />
              {!reversed && card.metadata?.phonetic && (
                <p className="text-sm font-mono text-muted-foreground">
                  {card.metadata.phonetic}
                </p>
              )}
              {isLanguage && !reversed && (
                <SpeakButton
                  text={card.front}
                  lang={card.targetLang}
                  showSlowToggle
                />
              )}
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isDictation
                ? "Type what you heard..."
                : "Type your answer and press Enter..."
            }
            readOnly={!!evaluation}
            className="h-12 rounded-xl text-base"
            autoComplete="off"
          />

          {!evaluation ? (
            <Button
              type="submit"
              disabled={!input.trim()}
              className="w-full rounded-xl"
            >
              Check Answer
            </Button>
          ) : (
            <div className="space-y-3">
              <div
                className={cn(
                  "rounded-xl border p-4 text-sm space-y-1.5",
                  overridden || evaluation.status === "exact"
                    ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                    : evaluation.status === "close"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
                )}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {overridden || evaluation.status === "exact" ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {overridden
                      ? "Marked as correct!"
                      : evaluation.status === "exact"
                        ? "Correct!"
                        : evaluation.status === "close"
                          ? "Almost! Minor typo."
                          : "Incorrect."}
                  </span>
                </div>
                <p className="text-foreground">
                  Expected:{" "}
                  <span className="font-semibold">
                    {evaluation.expectedClean}
                  </span>
                </p>
                {isDictation && card.back && (
                  <p className="text-muted-foreground">Meaning: {card.back}</p>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                {evaluation.status === "wrong" && !overridden && (
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setOverridden(true)}
                  >
                    Override: I knew it
                  </Button>
                )}
                <Button type="submit" className="flex-1 rounded-xl">
                  Continue (Enter)
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
