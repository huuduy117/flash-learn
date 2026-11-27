"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Brain, Check, Languages, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";
import { useCompleteOnboarding } from "@/hooks/use-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { BrandMark } from "@/components/brand-mark";
import { LANGUAGE_LEVELS, KNOWLEDGE_LEVELS, LANGUAGE_OPTIONS } from "@/lib/languages";
import type { DeckType } from "@/lib/types";
import { cn } from "@/lib/utils";

const GOAL_PRESETS = [
  { value: 10, label: "10 cards", hint: "Light · ~3 min" },
  { value: 20, label: "20 cards", hint: "Steady · ~7 min" },
  { value: 40, label: "40 cards", hint: "Focused · ~15 min" },
];

export default function OnboardingPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();
  const completeMutation = useCompleteOnboarding();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [track, setTrack] = useState<DeckType>("language");
  const [topic, setTopic] = useState("");
  const [targetLang, setTargetLang] = useState("en");
  const [sourceLang, setSourceLang] = useState("vi");
  const [level, setLevel] = useState("B1");
  const [dailyGoal, setDailyGoal] = useState(20);
  const [useAi, setUseAi] = useState(false);

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  const handleTrackSelect = (nextTrack: DeckType) => {
    setTrack(nextTrack);
    setLevel(nextTrack === "language" ? "B1" : "Beginner");
  };

  const handleSkip = async () => {
    try {
      await completeMutation.mutateAsync({
        skipped: true,
        dailyGoal,
        track,
        topic: "",
        useAi: false,
      });
      router.replace("/");
    } catch (error: any) {
      toast.error(error?.message || "Could not save onboarding state");
    }
  };

  const handleFinish = async () => {
    try {
      const result = await completeMutation.mutateAsync({
        skipped: false,
        dailyGoal,
        track,
        topic: topic.trim(),
        sourceLang: track === "language" ? sourceLang : null,
        targetLang: track === "language" ? targetLang : null,
        level: level || null,
        useAi,
      });

      toast.success(
        `Starter deck ready (${result.cardCount ?? 10} cards). Let's review!`,
      );

      if (result.deckId) {
        router.replace(`/study/${result.deckId}`);
      } else {
        router.replace("/");
      }
    } catch (error: any) {
      toast.error(error?.message || "Could not create starter deck");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--paper-bg)] px-4 py-8 text-foreground">
      <div className="mx-auto max-w-xl">
        {/* Top bar */}
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <BrandMark />
            <span className="text-base font-medium tracking-tight">
              FlashLearn
            </span>
          </Link>

          <button
            type="button"
            onClick={handleSkip}
            disabled={completeMutation.isPending}
            className="text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
          >
            Skip setup
          </button>
        </div>

        {/* Step indicator */}
        <div className="mb-6 flex items-center gap-2 font-mono text-xs text-muted-foreground">
          {[1, 2, 3].map((n) => (
            <div key={n} className="flex flex-1 items-center gap-2">
              <div
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors duration-150",
                  step >= n ? "bg-primary" : "bg-border",
                )}
              />
            </div>
          ))}
          <span className="ml-2 tabular-nums">{step}/3</span>
        </div>

        <Card className="border-border bg-card shadow-none">
          <CardContent className="p-6 sm:p-8">
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-medium tracking-tight">
                    What are you learning first?
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    FlashLearn adapts card layouts, pronunciation audio, and study modes to your track.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => handleTrackSelect("language")}
                    className={cn(
                      "flex flex-col items-start gap-3 rounded-xl border p-5 text-left transition-colors duration-150 cursor-pointer",
                      track === "language"
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-primary">
                      <Languages className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        A New Language
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Vocabulary, IPA phonetics, dictation, and spoken examples.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTrackSelect("knowledge")}
                    className={cn(
                      "flex flex-col items-start gap-3 rounded-xl border p-5 text-left transition-colors duration-150 cursor-pointer",
                      track === "knowledge"
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background text-primary">
                      <Brain className="h-4 w-4" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Technical &amp; Academic Knowledge
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Markdown notes, code blocks, math, and cloze deletion.
                      </p>
                    </div>
                  </button>
                </div>

                <Button
                  type="button"
                  onClick={() => setStep(2)}
                  className="h-10 w-full rounded-lg"
                >
                  Continue
                  <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-medium tracking-tight">
                    Set your topic &amp; daily goal
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Pick a small daily target you can hit even on busy days.
                  </p>
                </div>

                <div className="space-y-4">
                  {track === "language" ? (
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="onboard-target">Target language</Label>
                        <select
                          id="onboard-target"
                          value={targetLang}
                          onChange={(e) => setTargetLang(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                        >
                          {LANGUAGE_OPTIONS.map((lang) => (
                            <option key={lang.code} value={lang.code}>
                              {lang.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="onboard-source">Native language</Label>
                        <select
                          id="onboard-source"
                          value={sourceLang}
                          onChange={(e) => setSourceLang(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                        >
                          {LANGUAGE_OPTIONS.map((lang) => (
                            <option key={lang.code} value={lang.code}>
                              {lang.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="onboard-level">Level</Label>
                        <select
                          id="onboard-level"
                          value={level}
                          onChange={(e) => setLevel(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                        >
                          {LANGUAGE_LEVELS.map((lvl) => (
                            <option key={lvl} value={lvl}>
                              {lvl}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="onboard-klevel">Difficulty level</Label>
                      <select
                        id="onboard-klevel"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                      >
                        {KNOWLEDGE_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-topic">
                      Topic focus (optional)
                    </Label>
                    <Input
                      id="onboard-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder={
                        track === "language"
                          ? "e.g., Daily business communication, Travel"
                          : "e.g., PostgreSQL indexing, System design, TypeScript"
                      }
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Daily review goal</Label>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {GOAL_PRESETS.map((preset) => (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setDailyGoal(preset.value)}
                          className={cn(
                            "rounded-lg border p-3 text-left transition-colors duration-150 cursor-pointer",
                            dailyGoal === preset.value
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border hover:bg-muted/50",
                          )}
                        >
                          <p className="font-mono text-sm font-medium tabular-nums">
                            {preset.label}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {preset.hint}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="h-10 flex-1 rounded-lg"
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setStep(3)}
                    className="h-10 flex-1 rounded-lg"
                  >
                    Continue
                    <ArrowRight className="ml-2 h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-medium tracking-tight">
                    Ready for your first 10 cards
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    We&apos;ll create a starter deck and drop you straight into your first 60-second review session.
                  </p>
                </div>

                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => setUseAi(false)}
                    className={cn(
                      "flex w-full items-start justify-between rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer",
                      !useAi
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">
                        Curated instant starter deck
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Hand-verified 10 cards ready immediately with zero wait time.
                      </p>
                    </div>
                    {!useAi && (
                      <Check className="mt-0.5 h-4 w-4 text-primary" strokeWidth={1.5} />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setUseAi(true)}
                    disabled={!topic.trim()}
                    className={cn(
                      "flex w-full items-start justify-between rounded-xl border p-4 text-left transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
                      useAi
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:bg-muted/50",
                    )}
                  >
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                        <Sparkles className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
                        AI-tailored deck for &ldquo;{topic.trim() || "enter a topic in step 2"}&rdquo;
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Generates 10 custom cards (automatically falls back to curated starter if offline).
                      </p>
                    </div>
                    {useAi && (
                      <Check className="mt-0.5 h-4 w-4 text-primary" strokeWidth={1.5} />
                    )}
                  </button>
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStep(2)}
                    disabled={completeMutation.isPending}
                    className="h-10 flex-1 rounded-lg"
                  >
                    Back
                  </Button>
                  <Button
                    type="button"
                    onClick={handleFinish}
                    disabled={completeMutation.isPending}
                    className="h-10 flex-1 rounded-lg"
                  >
                    {completeMutation.isPending
                      ? "Preparing deck…"
                      : "Create & start studying"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
