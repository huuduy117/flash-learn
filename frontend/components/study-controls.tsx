"use client";

import type { ReviewRating } from "@/lib/types";
import { cn } from "@/lib/utils";

interface StudyControlsProps {
  onAgain: () => void;
  onHard: () => void;
  onGood: () => void;
  onEasy: () => void;
  intervals?: Record<ReviewRating, string>;
  disabled?: boolean;
}

export function StudyControls({
  onAgain,
  onHard,
  onGood,
  onEasy,
  intervals,
  disabled,
}: StudyControlsProps) {
  const buttons = [
    {
      key: "1",
      label: "Again",
      interval: intervals?.again ?? "10m",
      dotClass: "bg-[var(--semantic-negative)]",
      onClick: onAgain,
    },
    {
      key: "2",
      label: "Hard",
      interval: intervals?.hard ?? "1d",
      dotClass: "bg-muted-foreground",
      onClick: onHard,
    },
    {
      key: "3",
      label: "Good",
      interval: intervals?.good ?? "1d",
      dotClass: "bg-primary",
      onClick: onGood,
    },
    {
      key: "4",
      label: "Easy",
      interval: intervals?.easy ?? "4d",
      dotClass: "bg-[var(--semantic-positive)]",
      onClick: onEasy,
    },
  ];

  return (
    <div className="mx-auto grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
      {buttons.map((btn) => (
        <button
          key={btn.key}
          type="button"
          onClick={btn.onClick}
          disabled={disabled}
          className={cn(
            "flex flex-col items-center justify-center gap-1 rounded-lg border border-border bg-card px-4 py-3 text-center transition-[background-color,border-color,transform] duration-150 hover:border-foreground/20 hover:bg-muted/60 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50",
          )}
        >
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
            <span className={cn("h-1.5 w-1.5 rounded-full", btn.dotClass)} />
            <span>{btn.label}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-muted-foreground">
            <span>{btn.interval}</span>
            <kbd className="keycap hidden sm:inline-flex">{btn.key}</kbd>
          </span>
        </button>
      ))}
    </div>
  );
}
