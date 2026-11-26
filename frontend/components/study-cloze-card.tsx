"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RichContent } from "@/components/rich-content";
import { SpeakButton } from "@/components/speak-button";
import { parseClozeSegments } from "@/lib/cloze";
import {
  evaluateTypedAnswer,
  type ClozeExercise,
  type TypedAnswerEvaluation,
} from "@/lib/study-engine";
import type { ReviewRating, StudyCardItem } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StudyClozeCardProps {
  card: StudyCardItem;
  exercise: ClozeExercise;
  onComplete: (result: { correct: boolean; rating: ReviewRating }) => void;
}

export function StudyClozeCard({
  card,
  exercise,
  onComplete,
}: StudyClozeCardProps) {
  const segments = parseClozeSegments(exercise.promptText);
  const [values, setValues] = useState<Record<number, string>>({});
  const [results, setResults] = useState<TypedAnswerEvaluation[] | null>(null);
  const [overridden, setOverridden] = useState(false);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const isLanguage = card.deckType === "language";

  useEffect(() => {
    setValues({});
    setResults(null);
    setOverridden(false);
    firstInputRef.current?.focus();
  }, [card.id, exercise.promptText]);

  const allExact =
    results !== null && results.every((r) => r.status === "exact");
  const hasWrong =
    results !== null && results.some((r) => r.status === "wrong");
  const isCorrectOutcome =
    overridden || (results !== null && !hasWrong);

  const handleContinue = useCallback(() => {
    if (!results) return;
    if (overridden || allExact) {
      onComplete({ correct: true, rating: "good" });
    } else if (!hasWrong) {
      onComplete({ correct: true, rating: "hard" });
    } else {
      onComplete({ correct: false, rating: "again" });
    }
  }, [allExact, hasWrong, onComplete, overridden, results]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (results) {
      handleContinue();
      return;
    }

    const evaluated = exercise.blanks.map((blank, idx) =>
      evaluateTypedAnswer(values[idx] ?? "", blank.answer),
    );
    setResults(evaluated);
  };

  useEffect(() => {
    if (!results) return;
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
  }, [handleContinue, results]);

  let blankCursor = 0;

  return (
    <Card className="mx-auto w-full max-w-xl shadow-md">
      <CardContent className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <Badge variant="outline" className="text-xs">
            Cloze Fill-in{exercise.isSynthetic ? " · Context Sentence" : ""}
          </Badge>
          {isLanguage && exercise.isSynthetic && (
            <SpeakButton text={exercise.promptText} lang={card.targetLang} />
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-xl bg-muted/40 p-5 text-base sm:text-lg leading-loose text-foreground">
            {segments.map((seg, idx) => {
              if (seg.type === "text") {
                return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
              }

              const blankIdx = blankCursor++;
              const evalResult = results?.[blankIdx];
              const inputWidth = Math.max(8, Math.min(22, seg.answer.length + 3));

              return (
                <span key={idx} className="inline-flex items-center mx-1 align-middle">
                  <Input
                    ref={blankIdx === 0 ? firstInputRef : undefined}
                    value={values[blankIdx] ?? ""}
                    onChange={(e) =>
                      setValues((prev) => ({
                        ...prev,
                        [blankIdx]: e.target.value,
                      }))
                    }
                    placeholder={seg.hint || "..."}
                    readOnly={!!results}
                    style={{ width: `${inputWidth}ch` }}
                    className={cn(
                      "h-8 inline-block px-2 text-center font-medium rounded-lg",
                      evalResult?.status === "exact" &&
                        "border-green-500 bg-green-500/10 text-green-700 dark:text-green-300",
                      evalResult?.status === "close" &&
                        "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                      evalResult?.status === "wrong" &&
                        "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300",
                    )}
                    autoComplete="off"
                  />
                </span>
              );
            })}
          </div>

          {exercise.isSynthetic && card.back && (
            <p className="text-sm text-center text-muted-foreground">
              Meaning cue: <span className="font-medium text-foreground">{card.back}</span>
            </p>
          )}

          {!results ? (
            <Button type="submit" className="w-full rounded-xl">
              Check Answer
            </Button>
          ) : (
            <div className="space-y-3">
              <div
                className={cn(
                  "rounded-xl border p-4 text-sm space-y-2",
                  isCorrectOutcome
                    ? "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-300"
                    : "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
                )}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {isCorrectOutcome ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {overridden
                      ? "Marked as correct!"
                      : allExact
                        ? "All blanks correct!"
                        : !hasWrong
                          ? "Close! Minor typo detected."
                          : "Check the complete sentence below."}
                  </span>
                </div>
                <RichContent
                  content={exercise.promptText}
                  clozeMode="reveal"
                  className="text-foreground"
                />
                {!exercise.isSynthetic && card.back && (
                  <RichContent
                    content={card.back}
                    clozeMode="reveal"
                    className="text-muted-foreground"
                  />
                )}
                {card.explanation && (
                  <RichContent
                    content={card.explanation}
                    clozeMode="reveal"
                    className="text-muted-foreground border-t border-border/50 pt-2"
                  />
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                {hasWrong && !overridden && (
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
