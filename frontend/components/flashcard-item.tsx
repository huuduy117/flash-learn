"use client";

import React, { memo } from "react";
import { ImageIcon, Lightbulb, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakButton } from "@/components/speak-button";
import { RichContent } from "@/components/rich-content";
import { cn } from "@/lib/utils";
import type { DeckType, Flashcard } from "@/lib/types";

interface FlashcardItemProps {
  card: Flashcard;
  deckType?: DeckType;
  targetLang?: string | null;
  onEdit?: (card: Flashcard) => void;
  onDelete?: (card: Flashcard) => void;
}

const difficultyDots = {
  easy: "bg-[var(--semantic-positive)]",
  medium: "bg-muted-foreground",
  hard: "bg-[var(--semantic-negative)]",
} as const;

export const FlashcardItem = memo(function FlashcardItem({
  card,
  deckType,
  targetLang,
  onEdit,
  onDelete,
}: FlashcardItemProps) {
  const isLanguage = deckType === "language";

  return (
    <div className="group rounded-xl border border-border bg-card p-4 transition-colors duration-150 hover:border-foreground/20">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 capitalize">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  difficultyDots[card.difficulty],
                )}
              />
              {card.difficulty}
            </span>
            {card.cardType && card.cardType !== "basic" && (
              <span className="capitalize">{card.cardType}</span>
            )}
            {card.metadata?.partOfSpeech && (
              <span>{card.metadata.partOfSpeech}</span>
            )}
            <span className="tabular-nums">
              {card.repetitions} review{card.repetitions === 1 ? "" : "s"}
            </span>
            {card.hint && (
              <span className="inline-flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5" strokeWidth={1.5} />
                Hint
              </span>
            )}
            {card.imageUrl && (
              <span className="inline-flex items-center gap-1">
                <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.5} />
                Image
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <RichContent
                content={card.front}
                clozeMode="raw"
                className="font-medium text-foreground"
              />
              {card.metadata?.phonetic && (
                <span className="font-mono text-xs text-muted-foreground">
                  {card.metadata.phonetic}
                </span>
              )}
              {isLanguage && (
                <SpeakButton text={card.front} lang={targetLang} size="sm" />
              )}
            </div>
            <RichContent
              content={card.back}
              clozeMode="raw"
              className="line-clamp-2 text-sm text-muted-foreground"
            />
            {card.metadata?.examples?.[0]?.sentence && (
              <p className="text-xs text-muted-foreground">
                &ldquo;{card.metadata.examples[0].sentence}&rdquo;
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-within:opacity-100">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg"
            onClick={() => onEdit?.(card)}
          >
            <Pencil className="h-4 w-4" strokeWidth={1.5} />
            <span className="sr-only">Edit card</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-destructive hover:text-destructive"
            onClick={() => onDelete?.(card)}
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.5} />
            <span className="sr-only">Delete card</span>
          </Button>
        </div>
      </div>
    </div>
  );
});
