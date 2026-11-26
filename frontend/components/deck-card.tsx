"use client";

import React, { memo } from "react";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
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

export const DeckCard = memo(function DeckCard({
  deck,
  onEdit,
  onDelete,
}: DeckCardProps) {
  const formattedDate = deck.lastStudied
    ? dateFormatter.format(deck.lastStudied)
    : "New";
  const total = deck.cardCount || 0;
  const due = deck.dueCount ?? 0;
  const progressPct =
    total > 0
      ? Math.max(0, Math.min(100, Math.round(((total - due) / total) * 100)))
      : 0;
  const isLanguage = deck.deckType === "language";
  const trackMeta = isLanguage
    ? deck.targetLang
      ? `${deck.targetLang.toUpperCase()}${deck.sourceLang ? ` → ${deck.sourceLang.toUpperCase()}` : ""}`
      : "Language"
    : "Knowledge";

  return (
    <div className="group relative flex flex-col gap-4 rounded-xl border border-border bg-card p-5 transition-colors duration-150 hover:border-foreground/20">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 font-mono text-xs text-muted-foreground">
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              isLanguage ? "bg-primary" : "bg-muted-foreground",
            )}
          />
          <span className="truncate">
            {trackMeta}
            {deck.level ? ` · ${deck.level}` : ""}
          </span>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 rounded-md opacity-0 transition-opacity duration-150 group-hover:opacity-100 focus-visible:opacity-100"
            >
              <MoreVertical className="h-4 w-4" strokeWidth={1.5} />
              <span className="sr-only">Deck options</span>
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
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate text-base font-medium text-foreground">
            {deck.name || "Untitled deck"}
          </h3>
          <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
            {formattedDate}
          </span>
        </div>
        <p className="truncate text-sm text-muted-foreground">
          {deck.topic || "General"}
        </p>
        {deck.description ? (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {deck.description}
          </p>
        ) : null}
        {deck.tags && deck.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1.5">
            {deck.tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="font-mono text-xs text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </Link>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3.5">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2.5 font-mono text-xs tabular-nums">
          {due > 0 && (
            <span className="font-medium text-[var(--ink-accent)]">
              {due} due
            </span>
          )}
          <span className="text-muted-foreground">
            {deck.cardCount} cards
          </span>
        </div>
      </div>
    </div>
  );
});
