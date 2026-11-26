"use client";

import { useState } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface DemoCardSample {
  id: string;
  track: "Language" | "Knowledge";
  meta: string;
  front: string;
  subtitle?: string;
  back: string;
  detail: string;
}

const SAMPLE_CARDS: DemoCardSample[] = [
  {
    id: "lang-1",
    track: "Language",
    meta: "EN → VI · B2",
    front: "Ephemeral",
    subtitle: "/ɪˈfɛm.ər.əl/ · adjective",
    back: "Ngắn ngủi, chóng tàn",
    detail: "Fame in the digital age is often ephemeral.",
  },
  {
    id: "know-1",
    track: "Knowledge",
    meta: "Cognitive Science · SM-2",
    front: "Why does SM-2 increase intervals after each recall?",
    subtitle: "Memory consolidation",
    back: "Retrieving information right before forgetting strengthens long-term memory while reducing total review time.",
    detail: "Each successful recall multiplies the previous interval by the card's ease factor.",
  },
];

const DEMO_RATINGS = [
  { key: "1", label: "Again", interval: "10m", dotClass: "bg-[#dc2626]" },
  { key: "2", label: "Hard", interval: "12h", dotClass: "bg-[var(--paper-muted)]" },
  { key: "3", label: "Good", interval: "1d", dotClass: "bg-primary" },
  { key: "4", label: "Easy", interval: "4d", dotClass: "bg-[#16a34a]" },
] as const;

export function LandingPage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [scheduledNote, setScheduledNote] = useState<string | null>(null);

  const activeCard = SAMPLE_CARDS[activeIndex];

  const handleSelectTrack = (index: number) => {
    setActiveIndex(index);
    setFlipped(false);
    setScheduledNote(null);
  };

  const handleRate = (label: string, interval: string) => {
    setScheduledNote(`Scheduled "${label}" (${interval})`);
    setFlipped(false);
    setActiveIndex((prev) => (prev + 1) % SAMPLE_CARDS.length);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--paper-bg)] text-[var(--paper-ink)]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--paper-border)] bg-[var(--paper-bg)]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-primary">
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 text-primary-foreground"
                fill="none"
                aria-hidden="true"
              >
                <rect
                  x="2.5"
                  y="3.5"
                  width="11"
                  height="9"
                  rx="1.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <line
                  x1="2.5"
                  y1="6.5"
                  x2="13.5"
                  y2="6.5"
                  stroke="currentColor"
                  strokeWidth="1.25"
                />
              </svg>
            </span>
            <span className="text-base font-medium tracking-tight">
              FlashLearn
            </span>
          </Link>

          <nav className="flex items-center gap-6">
            <Link
              href="/login"
              className="text-sm font-normal text-[var(--paper-secondary)] transition-colors duration-150 hover:text-[var(--paper-ink)]"
            >
              Sign in
            </Link>
            <Button
              asChild
              className="h-9 rounded-lg px-4 text-sm font-medium"
            >
              <Link href="/register">Start free</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Asymmetric Split Hero */}
        <section className="mx-auto max-w-6xl px-6 py-16 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-6">
              <h1 className="font-[family-name:var(--font-display)] text-4xl font-normal leading-[1.06] tracking-[-0.025em] sm:text-5xl lg:text-[56px]">
                Remember vocabulary and technical concepts without re-reading notes
              </h1>

              <p className="mt-6 max-w-xl text-lg leading-7 text-[var(--paper-secondary)]">
                Build language and knowledge decks, schedule every review with
                SM-2 spaced repetition, and practice active recall with an AI
                tutor.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  size="lg"
                  asChild
                  className="h-11 rounded-lg px-6 text-sm font-medium"
                >
                  <Link href="/register">Start learning</Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  asChild
                  className="h-11 rounded-lg border-[var(--paper-border)] bg-[var(--paper-card)] px-6 text-sm font-medium text-[var(--paper-ink)] hover:bg-[var(--paper-raised)]"
                >
                  <Link href="/login">Open library</Link>
                </Button>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 text-xs text-[var(--paper-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="keycap">Space</kbd>
                  <span>flip card</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="keycap">1–4</kbd>
                  <span>schedule next review</span>
                </span>
              </div>
            </div>

            {/* Right Product Moment: Interactive Index Card Study Desk */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-[var(--paper-border)] bg-[var(--paper-card)] p-5 shadow-[0_8px_24px_rgba(31,27,22,0.06)] sm:p-6">
                {/* Desk Top Rail */}
                <div className="flex items-center justify-between border-b border-[var(--paper-border)] pb-4">
                  <div className="flex items-center gap-1 rounded-lg bg-[var(--paper-raised)] p-1">
                    {SAMPLE_CARDS.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectTrack(idx)}
                        className={cn(
                          "h-7 rounded-md px-3 text-xs transition-colors duration-150",
                          idx === activeIndex
                            ? "bg-[var(--paper-card)] font-medium text-[var(--paper-ink)] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                            : "font-normal text-[var(--paper-secondary)] hover:text-[var(--paper-ink)]",
                        )}
                      >
                        {item.track}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-xs tabular-nums text-[var(--paper-muted)]">
                    0{activeIndex + 1} / 0{SAMPLE_CARDS.length}
                  </span>
                </div>

                {/* 3D Index Card */}
                <div className="perspective-1000 my-5">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setFlipped((prev) => !prev)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setFlipped((prev) => !prev);
                      }
                    }}
                    className={cn(
                      "relative h-64 w-full cursor-pointer transition-transform duration-500 preserve-3d",
                      flipped && "rotate-y-180",
                    )}
                    aria-label="Flip sample flashcard"
                  >
                    {/* Front */}
                    <div className="absolute inset-0 backface-hidden flex flex-col justify-between rounded-xl border border-[var(--paper-border)] bg-[var(--paper-bg)] p-6">
                      <div className="flex items-center justify-between border-b border-[var(--paper-border)] pb-3">
                        <span className="font-mono text-xs text-[var(--paper-muted)]">
                          {activeCard.meta}
                        </span>
                        <RotateCcw
                          className="h-4 w-4 text-[var(--paper-muted)]"
                          strokeWidth={1.5}
                        />
                      </div>

                      <div className="my-auto py-3 text-center">
                        <p className="text-xl font-medium leading-snug text-[var(--paper-ink)] sm:text-2xl">
                          {activeCard.front}
                        </p>
                        {activeCard.subtitle && (
                          <p className="mt-2 font-mono text-xs text-[var(--paper-muted)]">
                            {activeCard.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-center gap-1.5 text-xs text-[var(--paper-muted)]">
                        <span>Click card to reveal answer</span>
                      </div>
                    </div>

                    {/* Back */}
                    <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col justify-between rounded-xl border border-[var(--paper-border)] border-t-2 border-t-primary bg-[var(--paper-card)] p-6">
                      <div className="flex items-center justify-between border-b border-[var(--paper-border)] pb-3">
                        <span className="font-mono text-xs text-[var(--ink-accent)]">
                          Answer
                        </span>
                        <RotateCcw
                          className="h-4 w-4 text-[var(--paper-muted)]"
                          strokeWidth={1.5}
                        />
                      </div>

                      <div className="my-auto space-y-2.5 py-2 text-center">
                        <p className="text-lg font-medium leading-snug text-[var(--paper-ink)]">
                          {activeCard.back}
                        </p>
                        <p className="text-sm leading-relaxed text-[var(--paper-secondary)]">
                          {activeCard.detail}
                        </p>
                      </div>

                      <div className="text-center text-xs text-[var(--paper-muted)]">
                        Rate recall below to preview SM-2 scheduling
                      </div>
                    </div>
                  </div>
                </div>

                {/* Rating Strip */}
                <div className="grid grid-cols-4 gap-2">
                  {DEMO_RATINGS.map((rating) => (
                    <button
                      key={rating.key}
                      type="button"
                      onClick={() => handleRate(rating.label, rating.interval)}
                      className="flex flex-col items-center gap-1 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-bg)] px-2 py-2.5 text-left transition-colors duration-150 hover:bg-[var(--paper-raised)] active:scale-[0.98]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--paper-ink)]">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            rating.dotClass,
                          )}
                        />
                        {rating.label}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-xs tabular-nums text-[var(--paper-muted)]">
                        <span>{rating.interval}</span>
                        <kbd className="keycap hidden sm:inline-flex">
                          {rating.key}
                        </kbd>
                      </span>
                    </button>
                  ))}
                </div>

                {scheduledNote && (
                  <p className="mt-3 text-center font-mono text-xs text-[var(--ink-accent)]">
                    {scheduledNote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Quiet 3-column Capabilities */}
        <section className="border-t border-[var(--paper-border)] py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-10 md:grid-cols-3">
              <div className="space-y-3">
                <p className="font-mono text-xs tabular-nums text-[var(--ink-accent)]">
                  01
                </p>
                <h2 className="text-lg font-medium text-[var(--paper-ink)]">
                  SM-2 spaced repetition
                </h2>
                <p className="text-sm leading-6 text-[var(--paper-secondary)]">
                  Four recall ratings adjust ease factor and intervals per card,
                  surfacing items right before memory fades and logging every
                  session.
                </p>
              </div>

              <div className="space-y-3">
                <p className="font-mono text-xs tabular-nums text-[var(--ink-accent)]">
                  02
                </p>
                <h2 className="text-lg font-medium text-[var(--paper-ink)]">
                  Language and knowledge tracks
                </h2>
                <p className="text-sm leading-6 text-[var(--paper-secondary)]">
                  Study vocabulary with IPA phonetics and speech playback, or
                  technical concepts with Markdown, code blocks, Cloze blanks,
                  Quiz, and Typing drills.
                </p>
              </div>

              <div className="space-y-3">
                <p className="font-mono text-xs tabular-nums text-[var(--ink-accent)]">
                  03
                </p>
                <h2 className="text-lg font-medium text-[var(--paper-ink)]">
                  AI study studio
                </h2>
                <p className="text-sm leading-6 text-[var(--paper-secondary)]">
                  Draft editable cards from topics, notes, or PDF documents,
                  request plain explanations on any card, and practice sentences
                  or Feynman checks.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--paper-border)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-[var(--paper-muted)] sm:flex-row">
          <p>&copy; {new Date().getFullYear()} FlashLearn</p>
          <div className="flex items-center gap-6">
            <Link
              href="/terms"
              className="transition-colors duration-150 hover:text-[var(--paper-ink)]"
            >
              Terms of service
            </Link>
            <Link
              href="/privacy"
              className="transition-colors duration-150 hover:text-[var(--paper-ink)]"
            >
              Privacy policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
