"use client";

import { useEffect, useState } from "react";
import { Lightbulb, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import { RichContent } from "@/components/rich-content";
import { hasClozeSyntax } from "@/lib/cloze";
import { cn } from "@/lib/utils";
import type { DeckType, Flashcard } from "@/lib/types";

interface StudyCardProps {
  card: Flashcard;
  deckType?: DeckType;
  targetLang?: string | null;
  sourceLang?: string | null;
  reversed?: boolean;
  isFlipped?: boolean;
  onFlip?: () => void;
}

export function StudyCard({
  card,
  deckType,
  targetLang,
  reversed = false,
  isFlipped: controlledFlipped,
  onFlip,
}: StudyCardProps) {
  const [internalFlipped, setInternalFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const isFlipped = controlledFlipped ?? internalFlipped;
  const isLanguage = deckType === "language";
  const isCloze = card.cardType === "cloze" || hasClozeSyntax(card.front);
  const isReversed = reversed && !isCloze;
  const frontContent = isReversed ? card.back : card.front;
  const backContent = isReversed ? card.front : card.back;

  useEffect(() => {
    setShowHint(false);
  }, [card.id]);

  const handleFlip = () => {
    if (controlledFlipped === undefined) {
      setInternalFlipped((prev) => !prev);
    }
    onFlip?.();
  };

  return (
    <div className="perspective-1000 mx-auto w-full max-w-xl">
      <div
        className={cn(
          "relative h-[24rem] w-full cursor-pointer transition-transform duration-500 preserve-3d sm:h-[26rem]",
          isFlipped && "rotate-y-180",
        )}
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (controlledFlipped !== undefined) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleFlip();
          }
        }}
      >
        {/* Front of card */}
        <div className="absolute inset-0 backface-hidden flex flex-col rounded-2xl border border-border bg-card p-6 text-center shadow-[0_8px_24px_rgba(0,0,0,0.05)] sm:p-8">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <span className="capitalize">{card.cardType || "card"}</span>
              {card.metadata?.partOfSpeech && (
                <span>· {card.metadata.partOfSpeech}</span>
              )}
            </div>
            <RotateCcw
              className="h-4 w-4 text-muted-foreground"
              strokeWidth={1.5}
            />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto py-4">
            <RichContent
              content={frontContent}
              clozeMode="mask"
              className="w-full text-xl font-medium text-foreground"
            />

            {!isReversed && card.metadata?.phonetic && (
              <p className="font-mono text-sm text-muted-foreground">
                {card.metadata.phonetic}
              </p>
            )}

            {isLanguage && !isReversed && (
              <SpeakButton
                text={card.front}
                lang={targetLang}
                showSlowToggle
              />
            )}

            {card.imageUrl && (
              <img
                src={card.imageUrl}
                alt="Flashcard visual"
                className="max-h-28 rounded-lg border border-border object-contain"
              />
            )}

            {card.hint && (
              <div onClick={(e) => e.stopPropagation()} className="pt-1">
                {showHint ? (
                  <p className="rounded-lg border border-border bg-muted px-3 py-1.5 text-xs text-foreground">
                    Hint: {card.hint}
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-lg text-xs text-muted-foreground"
                    onClick={() => setShowHint(true)}
                  >
                    <Lightbulb className="mr-1.5 h-3.5 w-3.5" strokeWidth={1.5} />
                    Show hint
                  </Button>
                )}
              </div>
            )}
          </div>

          <p className="flex shrink-0 items-center justify-center gap-1.5 pt-2 text-xs text-muted-foreground">
            <span>Click or press</span>
            <kbd className="keycap">Space</kbd>
            <span>to reveal answer</span>
          </p>
        </div>

        {/* Back of card */}
        <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col rounded-2xl border border-border border-t-2 border-t-primary bg-card p-6 text-center shadow-[0_8px_24px_rgba(0,0,0,0.05)] sm:p-8">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border pb-3">
            <span className="font-mono text-xs text-[var(--ink-accent)]">
              Answer
            </span>
            <RotateCcw
              className="h-4 w-4 text-muted-foreground"
              strokeWidth={1.5}
            />
          </div>

          <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto py-4">
            {isCloze ? (
              <div className="w-full space-y-3">
                <RichContent
                  content={card.front}
                  clozeMode="reveal"
                  className="text-lg text-foreground"
                />
                {card.back.trim() && (
                  <RichContent
                    content={card.back}
                    clozeMode="reveal"
                    className="border-t border-border pt-2 text-sm text-muted-foreground"
                  />
                )}
              </div>
            ) : (
              <>
                <RichContent
                  content={backContent}
                  clozeMode="reveal"
                  className="w-full text-lg font-medium text-foreground"
                />
                {isReversed && card.metadata?.phonetic && (
                  <p className="font-mono text-sm text-muted-foreground">
                    {card.metadata.phonetic}
                  </p>
                )}
                {isLanguage && isReversed && (
                  <SpeakButton
                    text={card.front}
                    lang={targetLang}
                    showSlowToggle
                  />
                )}
              </>
            )}

            {card.metadata?.examples && card.metadata.examples.length > 0 && (
              <div className="w-full space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-left">
                <p className="text-xs font-medium text-muted-foreground">
                  Examples
                </p>
                {card.metadata.examples.map((ex, idx) => (
                  <div key={idx} className="space-y-0.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-foreground">{ex.sentence}</p>
                      {isLanguage && (
                        <SpeakButton
                          text={ex.sentence}
                          lang={targetLang}
                          size="sm"
                        />
                      )}
                    </div>
                    {ex.translation && (
                      <p className="text-xs text-muted-foreground">
                        {ex.translation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {card.explanation && (
              <div className="w-full rounded-lg border border-border bg-muted/40 p-3 text-left text-sm">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Explanation
                </p>
                <RichContent content={card.explanation} clozeMode="reveal" />
              </div>
            )}
          </div>

          <p className="flex shrink-0 items-center justify-center gap-1.5 pt-2 text-xs text-muted-foreground">
            <span>Click or press</span>
            <kbd className="keycap">Space</kbd>
            <span>to see prompt</span>
          </p>
        </div>
      </div>
    </div>
  );
}
