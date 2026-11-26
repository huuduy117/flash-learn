"use client";

import { useRef, useState } from "react";
import {
  Check,
  FileText,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useBulkCreateCards } from "@/hooks/use-cards";
import { useToast } from "@/hooks/use-toast";
import { aiService } from "@/services/ai.service";
import type { DeckType, DraftFlashcard } from "@/lib/types";

interface AIInputBoxProps {
  deckId: number;
  deckType?: DeckType;
  onSaved?: (savedCount: number) => void;
}

type SourceTab = "topic" | "text" | "file";

interface EditableDraft extends DraftFlashcard {
  selected: boolean;
}

const MIN_COUNT = 1;
const MAX_COUNT = 15;

export function AIInputBox({
  deckId,
  deckType = "knowledge",
  onSaved,
}: AIInputBoxProps) {
  const { toast } = useToast();
  const bulkCreateMutation = useBulkCreateCards();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<SourceTab>("topic");
  const [topic, setTopic] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [count, setCount] = useState(5);

  const [isGenerating, setIsGenerating] = useState(false);
  const [summary, setSummary] = useState("");
  const [drafts, setDrafts] = useState<EditableDraft[]>([]);
  const [truncatedNotice, setTruncatedNotice] = useState(false);

  const increment = () => setCount((c) => Math.min(c + 1, MAX_COUNT));
  const decrement = () => setCount((c) => Math.max(c - 1, MIN_COUNT));

  const canGenerate =
    tab === "topic"
      ? topic.trim().length >= 2
      : tab === "text"
        ? sourceText.trim().length >= 20
        : Boolean(selectedFile);

  const handleGeneratePreview = async () => {
    if (!canGenerate) return;
    setIsGenerating(true);
    setTruncatedNotice(false);

    try {
      const response =
        tab === "file" && selectedFile
          ? await aiService.previewCardsFromFile(deckId, selectedFile, count)
          : await aiService.previewCards({
              deckId,
              mode: tab === "text" ? "text" : "topic",
              topic: tab === "topic" ? topic.trim() : undefined,
              sourceText: tab === "text" ? sourceText.trim() : undefined,
              count,
            });

      setSummary(response.summary || "");
      setTruncatedNotice(Boolean(response.truncated));
      setDrafts(
        (response.cards ?? []).map((card) => ({
          ...card,
          selected: true,
        })),
      );

      if ((response.cards ?? []).length === 0) {
        toast({
          title: "No cards generated",
          description: "Try rephrasing your prompt or providing more text.",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Preview failed",
        description: error?.message || "Could not generate preview cards",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const selectedCount = drafts.filter((d) => d.selected && d.front.trim() && d.back.trim()).length;
  const allSelected = drafts.length > 0 && drafts.every((d) => d.selected);

  const toggleAll = () => {
    const next = !allSelected;
    setDrafts((prev) => prev.map((d) => ({ ...d, selected: next })));
  };

  const updateDraft = (index: number, patch: Partial<EditableDraft>) => {
    setDrafts((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const updateDraftExample = (
    index: number,
    field: "sentence" | "translation",
    value: string,
  ) => {
    setDrafts((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const current = item.metadata?.examples?.[0] ?? { sentence: "" };
        const updatedExample = { ...current, [field]: value };
        const examples = updatedExample.sentence.trim() ? [updatedExample] : [];
        return {
          ...item,
          metadata: {
            ...(item.metadata ?? {}),
            examples,
          },
        };
      }),
    );
  };

  const removeDraft = (index: number) => {
    setDrafts((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveSelected = async () => {
    const validSelected = drafts.filter(
      (d) => d.selected && d.front.trim() && d.back.trim(),
    );
    if (validSelected.length === 0) return;

    try {
      const payload = validSelected.map(({ selected: _sel, ...rest }) => ({
        ...rest,
        front: rest.front.trim(),
        back: rest.back.trim(),
        hint: rest.hint?.trim() || null,
        explanation: rest.explanation?.trim() || null,
      }));
      const res = await bulkCreateMutation.mutateAsync({
        deckId,
        cards: payload,
      });
      toast({
        title: "Saved to deck",
        description: `Added ${res.count} flashcards to your deck.`,
      });
      setDrafts([]);
      setSummary("");
      setTopic("");
      setSourceText("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      onSaved?.(res.count);
    } catch (error: any) {
      toast({
        title: "Failed to save cards",
        description: error?.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="rounded-xl border border-border bg-card shadow-none">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <Sparkles className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
              AI card studio
            </CardTitle>
            <CardDescription>
              Draft from a topic, notes, or a PDF/Markdown/TXT file — review and edit before saving
            </CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-xs font-normal">
            {deckType === "language" ? "Language" : "Knowledge"}
          </Badge>
        </div>

        {/* Source Tabs */}
        <div className="flex flex-wrap gap-1.5 pt-2">
          <Button
            type="button"
            size="sm"
            variant={tab === "topic" ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setTab("topic")}
            disabled={isGenerating}
          >
            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
            Topic
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "text" ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setTab("text")}
            disabled={isGenerating}
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" />
            Paste Notes
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "file" ? "default" : "outline"}
            className="h-8 rounded-lg text-xs"
            onClick={() => setTab("file")}
            disabled={isGenerating}
          >
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            Upload File (.txt, .md, .pdf)
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {tab === "topic" && (
          <div className="space-y-1.5">
            <Label htmlFor="ai-topic-input" className="text-xs font-medium">
              Topic or Learning Focus
            </Label>
            <Textarea
              id="ai-topic-input"
              placeholder={
                deckType === "language"
                  ? "e.g., Ordering coffee, polite travel phrases, business idioms..."
                  : "e.g., React hooks lifecycle, CAP theorem, human immune system..."
              }
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="min-h-[80px] resize-none bg-background"
              disabled={isGenerating}
            />
          </div>
        )}

        {tab === "text" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="ai-notes-input" className="text-xs font-medium">
                Paste Study Notes, Article Excerpt, or Transcript
              </Label>
              <span className="text-xs text-muted-foreground tabular-nums">
                {sourceText.trim().length} / 20000 chars (min 20)
              </span>
            </div>
            <Textarea
              id="ai-notes-input"
              placeholder="Paste your lecture notes, article text, or vocabulary list here..."
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              className="min-h-[140px] bg-background"
              disabled={isGenerating}
            />
          </div>
        )}

        {tab === "file" && (
          <div className="space-y-2">
            <Label htmlFor="ai-file-input" className="text-xs font-medium">
              Choose Document (.txt, .md, .pdf — max 5 MB)
            </Label>
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-border bg-background p-4">
              <input
                ref={fileInputRef}
                id="ai-file-input"
                type="file"
                accept=".txt,.md,.markdown,.pdf,text/plain,text/markdown,application/pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-primary hover:file:bg-primary/20"
                disabled={isGenerating}
              />
              {selectedFile && (
                <span className="text-xs text-muted-foreground">
                  {selectedFile.name} ({Math.max(1, Math.round(selectedFile.size / 1024))} KB)
                </span>
              )}
            </div>
          </div>
        )}

        {/* Card count stepper & Generate Preview button */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Label className="text-sm font-medium text-foreground">
              Cards to draft
            </Label>
            <div className="flex items-center gap-2">
              <Button
                id="ai-count-decrement"
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg bg-background"
                onClick={decrement}
                disabled={count <= MIN_COUNT || isGenerating}
                aria-label="Decrease card count"
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span
                id="ai-card-count-display"
                className="w-7 text-center text-base font-semibold tabular-nums"
                aria-live="polite"
              >
                {count}
              </span>
              <Button
                id="ai-count-increment"
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg bg-background"
                onClick={increment}
                disabled={count >= MAX_COUNT || isGenerating}
                aria-label="Increase card count"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <Button
            id="ai-generate-btn"
            type="button"
            onClick={handleGeneratePreview}
            disabled={!canGenerate || isGenerating}
            className="rounded-xl"
          >
            {isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Drafting {count} cards...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate Preview ({count})
              </>
            )}
          </Button>
        </div>

        {/* Preview & Edit Drafts Section */}
        {drafts.length > 0 && (
          <div className="mt-4 space-y-4 border-t border-border pt-4">
            {summary && (
              <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  Source summary
                </p>
                <p className="leading-relaxed text-muted-foreground">{summary}</p>
              </div>
            )}

            {truncatedNotice && (
              <p className="text-xs text-amber-600 dark:text-amber-400">
                Note: Your document exceeded 18,000 characters, so AI processed the opening section.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg text-xs bg-background"
                  onClick={toggleAll}
                >
                  {allSelected ? "Deselect All" : "Select All"} ({drafts.length})
                </Button>
                <span className="text-xs text-muted-foreground">
                  Edit any field below before saving
                </span>
              </div>

              <Button
                type="button"
                size="sm"
                className="rounded-xl"
                disabled={selectedCount === 0 || bulkCreateMutation.isPending}
                onClick={handleSaveSelected}
              >
                {bulkCreateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Check className="mr-1.5 h-3.5 w-3.5" />
                    Save Selected ({selectedCount})
                  </>
                )}
              </Button>
            </div>

            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {drafts.map((draft, idx) => (
                <div
                  key={idx}
                  className={`rounded-lg border p-3 space-y-2.5 bg-background transition-opacity duration-150 ${
                    draft.selected ? "border-border" : "border-border/50 opacity-60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.selected}
                        onChange={(e) =>
                          updateDraft(idx, { selected: e.target.checked })
                        }
                        className="h-4 w-4 accent-primary rounded"
                      />
                      <span>Draft card #{idx + 1}</span>
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-destructive"
                      onClick={() => removeDraft(idx)}
                      aria-label={`Remove draft ${idx + 1}`}
                    >
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Front</Label>
                      <Input
                        value={draft.front}
                        onChange={(e) => updateDraft(idx, { front: e.target.value })}
                        placeholder="Front"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Back</Label>
                      <Input
                        value={draft.back}
                        onChange={(e) => updateDraft(idx, { back: e.target.value })}
                        placeholder="Back"
                      />
                    </div>
                  </div>

                  {(deckType === "language" ||
                    draft.metadata?.phonetic ||
                    draft.metadata?.examples?.[0]?.sentence) && (
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Phonetic / IPA
                        </Label>
                        <Input
                          value={draft.metadata?.phonetic ?? ""}
                          onChange={(e) =>
                            updateDraft(idx, {
                              metadata: {
                                ...(draft.metadata ?? {}),
                                phonetic: e.target.value,
                              },
                            })
                          }
                          placeholder="/phonetic/"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">
                          Example sentence
                        </Label>
                        <Input
                          value={draft.metadata?.examples?.[0]?.sentence ?? ""}
                          onChange={(e) =>
                            updateDraftExample(idx, "sentence", e.target.value)
                          }
                          placeholder="Natural example sentence"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Hint</Label>
                      <Input
                        value={draft.hint ?? ""}
                        onChange={(e) => updateDraft(idx, { hint: e.target.value })}
                        placeholder="Optional hint"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Explanation
                      </Label>
                      <Input
                        value={draft.explanation ?? ""}
                        onChange={(e) =>
                          updateDraft(idx, { explanation: e.target.value })
                        }
                        placeholder="Optional note or context"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
