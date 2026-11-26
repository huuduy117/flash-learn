"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  Check,
  Compass,
  Languages,
  Loader2,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { AppSidebar } from "@/components/app-sidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/auth-context";
import {
  useApplyLearningPath,
  useDeleteLearningPath,
  useLearningPaths,
} from "@/hooks/use-paths";
import { useToast } from "@/hooks/use-toast";
import {
  KNOWLEDGE_LEVELS,
  LANGUAGE_LEVELS,
  LANGUAGE_OPTIONS,
} from "@/lib/languages";
import { aiService } from "@/services/ai.service";
import type { DeckType, GeneratedLearningPath } from "@/lib/types";

export default function LearningPathsPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { isAuthenticated, isInitializing } = useAuth();

  const { data: savedPaths = [], isLoading: isLoadingPaths } =
    useLearningPaths(isAuthenticated);
  const applyPathMutation = useApplyLearningPath();
  const deletePathMutation = useDeleteLearningPath();

  const [goal, setGoal] = useState("");
  const [track, setTrack] = useState<DeckType>("language");
  const [targetLang, setTargetLang] = useState("ja");
  const [sourceLang, setSourceLang] = useState("vi");
  const [level, setLevel] = useState("A1");
  const [moduleCount, setModuleCount] = useState(4);

  const [isGenerating, setIsGenerating] = useState(false);
  const [draftPath, setDraftPath] = useState<GeneratedLearningPath | null>(
    null,
  );
  const [selectedModules, setSelectedModules] = useState<Record<number, boolean>>(
    {},
  );

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  const handleTrackChange = (nextTrack: DeckType) => {
    setTrack(nextTrack);
    setLevel(nextTrack === "language" ? "A1" : "Beginner");
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (goal.trim().length < 3) return;

    setIsGenerating(true);
    try {
      const res = await aiService.generateLearningPath({
        goal: goal.trim(),
        track,
        sourceLang: track === "language" ? sourceLang : null,
        targetLang: track === "language" ? targetLang : null,
        level,
        moduleCount,
      });
      setDraftPath(res.path);
      const initialSelection: Record<number, boolean> = {};
      res.path.modules.forEach((_, idx) => {
        initialSelection[idx] = true;
      });
      setSelectedModules(initialSelection);
    } catch (err: any) {
      toast({
        title: "Generation failed",
        description: err?.message || "Could not generate learning path",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyPath = async () => {
    if (!draftPath) return;
    const chosenModules = draftPath.modules.filter(
      (_, idx) => selectedModules[idx] !== false,
    );
    if (chosenModules.length === 0) {
      toast({
        title: "Select at least one module",
        variant: "destructive",
      });
      return;
    }

    try {
      const res = await applyPathMutation.mutateAsync({
        ...draftPath,
        modules: chosenModules,
      });
      toast({
        title: "Learning Path Created",
        description: `Created ${res.decks.length} study decks and saved your roadmap.`,
      });
      setDraftPath(null);
      setGoal("");
    } catch (err: any) {
      toast({
        title: "Failed to save path",
        description: err?.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleDeleteSavedPath = async (id: string) => {
    try {
      await deletePathMutation.mutateAsync(Number(id));
      toast({ title: "Learning path removed" });
    } catch (err: any) {
      toast({
        title: "Delete failed",
        description: err?.message || "Could not delete learning path",
        variant: "destructive",
      });
    }
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 p-6 flex items-center justify-center min-h-[60vh]">
          <p className="text-muted-foreground">Loading...</p>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      <main className="md:ml-60">
        <div className="mx-auto max-w-5xl p-4 md:p-6 lg:p-8 space-y-8">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Compass className="h-6 w-6 text-primary" />
              AI Learning Paths
            </h1>
            <p className="text-muted-foreground">
              Turn any learning goal into a structured multi-deck curriculum with starter flashcards
            </p>
          </div>

          {/* Generator Form */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Design a New Roadmap</CardTitle>
              <CardDescription>
                Choose Language or Knowledge track and tell AI what you want to master
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-5">
                <div className="grid grid-cols-2 gap-3 max-w-md">
                  <button
                    type="button"
                    onClick={() => handleTrackChange("language")}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors duration-150 ${
                      track === "language"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <Languages className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-sm font-medium">Language</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTrackChange("knowledge")}
                    className={`flex items-center gap-2 rounded-xl border p-3 text-left transition-colors duration-150 ${
                      track === "knowledge"
                        ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <Brain className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    <span className="text-sm font-medium">Knowledge</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="path-goal-input">Your Learning Goal</Label>
                  <Input
                    id="path-goal-input"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder={
                      track === "language"
                        ? "e.g., Survival Japanese for a 2-week trip, IELTS Academic Band 7 vocabulary..."
                        : "e.g., System Design fundamentals, PostgreSQL performance tuning, Macroeconomics 101..."
                    }
                    disabled={isGenerating}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                  {track === "language" && (
                    <>
                      <div className="space-y-1.5">
                        <Label>Target Language</Label>
                        <Select value={targetLang} onValueChange={setTargetLang}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGE_OPTIONS.map((lang) => (
                              <SelectItem key={lang.code} value={lang.code}>
                                {lang.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1.5">
                        <Label>Explain In</Label>
                        <Select value={sourceLang} onValueChange={setSourceLang}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGE_OPTIONS.map((lang) => (
                              <SelectItem key={lang.code} value={lang.code}>
                                {lang.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <Label>Starting Level</Label>
                    <Select value={level} onValueChange={setLevel}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(track === "language"
                          ? LANGUAGE_LEVELS
                          : KNOWLEDGE_LEVELS
                        ).map((lvl) => (
                          <SelectItem key={lvl} value={lvl}>
                            {lvl}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Modules (Decks)</Label>
                    <Select
                      value={String(moduleCount)}
                      onValueChange={(v) => setModuleCount(Number(v))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[2, 3, 4, 5, 6].map((n) => (
                          <SelectItem key={n} value={String(n)}>
                            {n} modules
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="rounded-xl"
                  disabled={isGenerating || goal.trim().length < 3}
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Building Curriculum...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Generate Learning Path
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Draft Path Preview */}
          {draftPath && (
            <Card className="border-primary/40 bg-primary/5">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Badge variant="outline" className="mb-2">
                      Draft Curriculum Preview
                    </Badge>
                    <CardTitle className="text-xl">{draftPath.title}</CardTitle>
                    {draftPath.overview && (
                      <CardDescription className="mt-1">
                        {draftPath.overview}
                      </CardDescription>
                    )}
                  </div>
                  <Button
                    type="button"
                    className="rounded-xl"
                    disabled={applyPathMutation.isPending}
                    onClick={handleApplyPath}
                  >
                    {applyPathMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Creating Decks...
                      </>
                    ) : (
                      <>
                        <Check className="mr-2 h-4 w-4" />
                        Create Decks &amp; Save Path
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                {draftPath.modules.map((mod, idx) => {
                  const checked = selectedModules[idx] !== false;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border bg-background p-4 space-y-2.5 ${
                        checked ? "border-border" : "border-border/50 opacity-60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedModules((prev) => ({
                                ...prev,
                                [idx]: e.target.checked,
                              }))
                            }
                            className="mt-1 h-4 w-4 accent-primary rounded"
                          />
                          <div>
                            <p className="font-semibold text-sm">
                              {idx + 1}. {mod.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {mod.description}
                            </p>
                          </div>
                        </label>
                        <Badge variant="secondary" className="text-[11px] shrink-0">
                          {mod.cards.length} cards
                        </Badge>
                      </div>

                      {mod.objectives.length > 0 && (
                        <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
                          {mod.objectives.map((obj, oIdx) => (
                            <li key={oIdx}>{obj}</li>
                          ))}
                        </ul>
                      )}

                      {mod.cards.length > 0 && (
                        <div className="border-t border-border/70 pt-2 space-y-1">
                          <p className="text-[11px] font-medium text-muted-foreground">
                            Starter cards:
                          </p>
                          {mod.cards.slice(0, 3).map((c, cIdx) => (
                            <div
                              key={cIdx}
                              className="text-xs flex justify-between gap-2 text-foreground/85"
                            >
                              <span className="truncate font-medium">
                                {c.front}
                              </span>
                              <span className="truncate text-muted-foreground">
                                {c.back}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {/* Saved Learning Paths */}
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">
              Saved Roadmaps ({savedPaths.length})
            </h2>

            {isLoadingPaths ? (
              <p className="text-sm text-muted-foreground">
                Loading saved learning paths...
              </p>
            ) : savedPaths.length === 0 ? (
              <Card className="border-dashed">
                <CardContent className="p-8 text-center text-sm text-muted-foreground">
                  No saved learning paths yet. Generate your first curriculum above!
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {savedPaths.map((path) => (
                  <Card key={path.id}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <Badge variant="secondary">
                              {path.track === "language"
                                ? "Language"
                                : "Knowledge"}
                            </Badge>
                            {path.level && (
                              <Badge variant="outline">{path.level}</Badge>
                            )}
                          </div>
                          <CardTitle className="text-lg">{path.title}</CardTitle>
                          {path.overview && (
                            <CardDescription className="mt-1">
                              {path.overview}
                            </CardDescription>
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteSavedPath(path.id)}
                          aria-label={`Delete ${path.title}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="grid gap-3 sm:grid-cols-2">
                      {path.modules.map((mod, mIdx) => (
                        <Link
                          key={`${mod.deckId}-${mIdx}`}
                          href={`/decks/${mod.deckId}`}
                          className="group rounded-xl border border-border p-3 hover:border-primary/40 hover:bg-muted/30 transition-colors flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate group-hover:text-primary transition-colors">
                              {mIdx + 1}. {mod.title}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {mod.cardCount} starter cards
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary shrink-0" />
                        </Link>
                      ))}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
