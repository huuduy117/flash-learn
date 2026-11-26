"use client";

import React, { memo } from "react";
import Link from "next/link";
import { Brain, Languages, MoreVertical } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Deck } from "@/lib/types";

interface DeckCardProps {
  deck: Deck;
  onEdit?: (deck: Deck) => void;
  onDelete?: (deck: Deck) => void;
}

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});

export const DeckCard = memo(function DeckCard({ deck, onEdit, onDelete }: DeckCardProps) {
  const formattedDate = deck.lastStudied
    ? dateFormatter.format(deck.lastStudied)
    : "Not studied yet";
  const total = deck.cardCount || 0;
  const due = deck.dueCount ?? 0;
  const progressPct =
    total > 0
      ? Math.max(0, Math.min(100, Math.round(((total - due) / total) * 100)))
      : 0;
  const isLanguage = deck.deckType === "language";
  const langLabel = isLanguage
    ? deck.targetLang
      ? `${deck.targetLang.toUpperCase()}${deck.sourceLang ? ` → ${deck.sourceLang.toUpperCase()}` : ""}`
      : "Language"
    : "Knowledge";

  return (
    <Card className="group relative flex flex-col gap-4 p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge
            variant="secondary"
            className={
              isLanguage
                ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1"
                : "bg-purple-500/10 text-purple-600 dark:text-purple-400 gap-1"
            }
          >
            {isLanguage ? (
              <Languages className="h-3 w-3" />
            ) : (
              <Brain className="h-3 w-3" />
            )}
            <span>{langLabel}</span>
          </Badge>
          {deck.level && (
            <Badge variant="outline" className="text-[11px]">
              {deck.level}
            </Badge>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100 shrink-0"
            >
              <MoreVertical className="h-4 w-4" />
              <span className="sr-only">More options</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit?.(deck)}>
              Edit deck
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onDelete?.(deck)}
              className="text-destructive"
            >
              Delete deck
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Link href={`/decks/${deck.id}`} className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-semibold text-foreground truncate">
            {deck.name || "Untitled deck"}
          </h3>
          <span className="text-[11px] text-muted-foreground shrink-0">
            {formattedDate}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {deck.topic || "No topic"}
        </p>
        {deck.description ? (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {deck.description}
          </p>
        ) : null}
        {deck.tags && deck.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1">
            {deck.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </Link>

      <div className="mt-auto flex items-center justify-between gap-2 pt-4 border-t border-border/50">
        <div className="h-1.5 flex-1 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {due > 0 && (
            <Badge
              variant="secondary"
              className="bg-orange-500/15 text-orange-600 dark:text-orange-400 hover:bg-orange-500/20"
            >
              {due} due
            </Badge>
          )}
          <Badge
            variant="secondary"
            className="bg-primary/10 text-primary hover:bg-primary/20"
          >
            {deck.cardCount} cards
          </Badge>
        </div>
      </div>
    </Card>
  );
});
