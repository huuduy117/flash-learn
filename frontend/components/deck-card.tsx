"use client";

import React, { memo } from "react";
import Link from "next/link";
import { MoreVertical } from "lucide-react";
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

  return (
    <Card className="group relative flex flex-col gap-4 p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between">
        <span className="text-xs text-muted-foreground">{formattedDate}</span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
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
        <h3 className="text-lg font-semibold text-foreground">
          {deck.name || "Untitled deck"}
        </h3>
        <p className="text-sm text-muted-foreground">
          {deck.topic || "No topic"}
        </p>
        {deck.description ? (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {deck.description}
          </p>
        ) : null}
      </Link>

      <div className="mt-auto flex items-center justify-between pt-4 border-t border-border/50">
        <div className="h-1 flex-1 rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary/30"
            style={{ width: "60%" }}
          />
        </div>
        <Badge
          variant="secondary"
          className="ml-3 bg-primary/10 text-primary hover:bg-primary/20"
        >
          {deck.cardCount} cards
        </Badge>
      </div>
    </Card>
  );
});
