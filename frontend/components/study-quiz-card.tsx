"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichContent } from "@/components/rich-content";
import { SpeakButton } from "@/components/speak-button";
import type { QuizOption } from "@/lib/study-engine";
import type { ReviewRating, StudyCardItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StudyQuizCardProps {
  card: StudyCardItem;
  options: QuizOption[];
  reversed?: boolean;
  onComplete: (result: { correct: boolean; rating: ReviewRating }) => void;
  onSwitchToTyping?: () => void;
}

export function StudyQuizCard({
  card,
  options,
  reversed = false,
  onComplete,
  onSwitchToTyping,
}: StudyQuizCardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const isLanguage = card.deckType === "language";
  const promptText = reversed ? card.back : card.front;

  useEffect(() => {
    setSelectedId(null);
  }, [card.id]);

  const selectedOption = options.find((o) => o.id === selectedId) ?? null;
  const isAnswered = selectedOption !== null;
  const isCorrect = selectedOption?.isCorrect ?? false;

  const handleContinue = useCallback(() => {
    if (!selectedOption) return;
    onComplete({
      correct: selectedOption.isCorrect,
      rating: selectedOption.isCorrect ? "good" : "again",
    });
  }, [onComplete, selectedOption]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (!isAnswered && options.length >= 2) {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx >= 0 && options[idx]) {
          e.preventDefault();
          setSelectedId(options[idx].id);
        }
        return;
      }

      if (isAnswered && (e.key === "Enter" || e.code === "Space")) {
        e.preventDefault();
        handleContinue();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleContinue, isAnswered, options]);

  if (options.length < 2) {
    return (
      <Card className="mx-auto w-full max-w-xl">
        <CardContent className="p-8 text-center space-y-4">
          <p className="text-lg font-medium text-foreground">
            Not enough cards for Multiple Choice
          </p>
          <p className="text-sm text-muted-foreground">
            Quiz mode needs at least 2 distinct cards in the pool to create
            distractors.
          </p>
          {onSwitchToTyping && (
            <Button onClick={onSwitchToTyping} className="rounded-xl">
              Switch to Typing Mode
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="mx-auto w-full max-w-xl shadow-md">
      <CardContent className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline" className="text-xs">
            Multiple Choice {reversed ? "· Reversed" : ""}
          </Badge>
          {isLanguage && !reversed && (
            <SpeakButton text={card.front} lang={card.targetLang} showSlowToggle />
          )}
        </div>

        <div className="rounded-xl bg-muted/40 p-5 text-center space-y-2">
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
        </div>

        <div className="grid gap-2.5">
          {options.map((option, idx) => {
            const isSelected = option.id === selectedId;
            let stateClasses = "hover:bg-muted/60 border-border";

            if (isAnswered) {
              if (option.isCorrect) {
                stateClasses =
                  "border-green-500 bg-green-500/10 text-green-700 dark:text-green-300";
              } else if (isSelected) {
                stateClasses =
                  "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300";
              } else {
                stateClasses = "opacity-60 border-border";
              }
            }

            return (
              <button
                key={option.id}
                type="button"
                disabled={isAnswered}
                onClick={() => setSelectedId(option.id)}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer disabled:cursor-default",
                  stateClasses,
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <kbd className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-background text-xs font-mono">
                    {idx + 1}
                  </kbd>
                  <span className="text-sm sm:text-base font-medium break-words">
                    {option.text}
                  </span>
                </div>
                {isAnswered && option.isCorrect && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" />
                )}
                {isAnswered && isSelected && !option.isCorrect && (
                  <XCircle className="h-5 w-5 shrink-0 text-red-500" />
                )}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="space-y-4 pt-2 border-t border-border/60">
            <div
              className={cn(
                "rounded-xl p-3 text-sm font-medium",
                isCorrect
                  ? "bg-green-500/10 text-green-700 dark:text-green-300"
                  : "bg-red-500/10 text-red-700 dark:text-red-300",
              )}
            >
              {isCorrect ? "Correct!" : "Not quite — review the highlighted answer above."}
            </div>

            {(card.explanation || card.metadata?.examples?.[0]) && (
              <div className="rounded-xl bg-muted/40 p-3 text-sm space-y-1.5">
                {card.metadata?.examples?.[0] && (
                  <p className="italic text-foreground/90">
                    &ldquo;{card.metadata.examples[0].sentence}&rdquo;
                  </p>
                )}
                {card.explanation && (
                  <RichContent
                    content={card.explanation}
                    clozeMode="reveal"
                    className="text-muted-foreground"
                  />
                )}
              </div>
            )}

            <Button onClick={handleContinue} className="w-full rounded-xl">
              Continue
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
