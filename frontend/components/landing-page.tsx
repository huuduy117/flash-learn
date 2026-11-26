"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Flame,
  Languages,
  Brain,
  Sparkles,
  ArrowRight,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface DemoCardProps {
  track: string;
  badgeClassName: string;
  frontTitle: string;
  frontSubtitle?: string;
  backTitle: string;
  backDetail: string;
}

function InteractiveDemoCard({
  track,
  badgeClassName,
  frontTitle,
  frontSubtitle,
  backTitle,
  backDetail,
}: DemoCardProps) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="perspective-1000 w-full">
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        className={cn(
          "relative h-64 w-full cursor-pointer transition-transform duration-500 preserve-3d",
          flipped && "rotate-y-180",
        )}
      >
        <div className="absolute inset-0 backface-hidden flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className={badgeClassName}>
              {track}
            </Badge>
            <RotateCcw className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="text-center my-auto px-2">
            <p className="text-2xl font-bold text-foreground">{frontTitle}</p>
            {frontSubtitle && (
              <p className="mt-2 text-sm text-muted-foreground font-mono">
                {frontSubtitle}
              </p>
            )}
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Click to flip card
          </p>
        </div>

        <div className="absolute inset-0 backface-hidden rotate-y-180 flex flex-col justify-between rounded-2xl border border-primary/25 bg-primary/5 p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              Answer
            </Badge>
            <RotateCcw className="h-4 w-4 text-primary" />
          </div>
          <div className="text-center my-auto px-2 space-y-2">
            <p className="text-lg font-semibold text-foreground">{backTitle}</p>
            <p className="text-sm text-muted-foreground">{backDetail}</p>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            Click to flip back
          </p>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/60 bg-background/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary">
              <Flame className="h-6 w-6 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-foreground">
              FlashLearn
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild className="rounded-xl">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button asChild className="rounded-xl">
              <Link href="/register">
                Get Started
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 py-14 md:px-6 md:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <Badge
              variant="secondary"
              className="mb-4 bg-primary/10 text-primary px-3 py-1"
            >
              Language &amp; Knowledge Learning Platform
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Master new languages &amp; complex knowledge faster
            </h1>
            <p className="mt-5 text-lg text-muted-foreground leading-relaxed">
              Combine scientifically-backed SM-2 spaced repetition with an AI
              card generator to build lasting vocabulary, concepts, and daily
              study habits.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button size="lg" asChild className="w-full sm:w-auto rounded-xl px-8">
                <Link href="/register">
                  Start Learning Free
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                size="lg"
                variant="outline"
                asChild
                className="w-full sm:w-auto rounded-xl px-8"
              >
                <Link href="/login">Sign in to Library</Link>
              </Button>
            </div>
          </div>

          {/* Interactive 2-card Demo */}
          <div className="mt-14">
            <p className="text-center text-sm font-medium text-muted-foreground mb-4">
              Try flipping a sample card — built for both Language &amp; Knowledge tracks
            </p>
            <div className="grid gap-6 md:grid-cols-2 max-w-4xl mx-auto">
              <InteractiveDemoCard
                track="Language Track"
                badgeClassName="bg-blue-500/10 text-blue-600 dark:text-blue-400"
                frontTitle="Ephemeral"
                frontSubtitle="/ɪˈfɛm.ər.əl/ · adjective"
                backTitle="Ngắn ngủi, chóng tàn"
                backDetail='Example: "Fame in the digital age is often ephemeral."'
              />
              <InteractiveDemoCard
                track="Knowledge Track"
                badgeClassName="bg-purple-500/10 text-purple-600 dark:text-purple-400"
                frontTitle="What is Spaced Repetition?"
                frontSubtitle="Cognitive Science · Memory"
                backTitle="Reviewing at increasing intervals"
                backDetail="Reviews are scheduled right before you forget, cutting total study time while boosting long-term retention."
              />
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="border-t border-border/60 bg-muted/30 py-16">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="grid gap-6 md:grid-cols-3">
              <Card>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                    <Brain className="h-6 w-6 text-primary" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">
                    Smart Spaced Repetition
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    4-level SM-2 scheduling (Again, Hard, Good, Easy) adapts
                    intervals to your memory and tracks every review log.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10">
                    <Languages className="h-6 w-6 text-blue-500" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">
                    Language Mastery
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Organize vocabulary decks, build daily recall streaks, and
                    review due words right when they are about to fade.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/10">
                    <Sparkles className="h-6 w-6 text-amber-500" />
                  </div>
                  <h2 className="text-xl font-semibold text-foreground">
                    AI Knowledge Copilot
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    Turn any topic into structured study flashcards in seconds so
                    you spend more time learning and less time formatting.
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Keyboard shortcuts (Space + 1–4)
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Daily streak tracking
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Light &amp; dark mode
              </span>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/60 py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-4 text-sm text-muted-foreground md:px-6">
          <p>&copy; {new Date().getFullYear()} FlashLearn</p>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-foreground">
              Terms of Service
            </Link>
            <Link href="/privacy" className="hover:text-foreground">
              Privacy Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
