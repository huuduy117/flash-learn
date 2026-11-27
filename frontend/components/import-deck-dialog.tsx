"use client";

import { useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FileUp, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useDecks } from "@/hooks/use-decks";
import { queryKeys } from "@/lib/query-keys";
import {
  importExportService,
  type ImportPreviewResponse,
} from "@/services/import-export.service";
import type { DeckType, DraftFlashcard } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ImportDeckDialogProps {
  defaultDeckId?: number;
  onImported?: (deckId: number, count: number) => void;
  trigger?: React.ReactNode;
}

export function ImportDeckDialog({
  defaultDeckId,
  onImported,
  trigger,
}: ImportDeckDialogProps) {
  const queryClient = useQueryClient();
  const { data: decks = [] } = useDecks();
  const fileRef = useRef<HTMLInputElement>(null);

  const [open, setOpen] = useState(false);
  const [sourceTab, setSourceTab] = useState<"file" | "paste">("file");
  const [pasteFormat, setPasteFormat] = useState<"csv" | "quizlet" | "json">(
    "quizlet",
  );
  const [rawText, setRawText] = useState("");
  const [termSep, setTermSep] = useState("auto");
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [preview, setPreview] = useState<ImportPreviewResponse | null>(null);
  const [frontCol, setFrontCol] = useState(0);
  const [backCol, setBackCol] = useState(1);

  const [targetMode, setTargetMode] = useState<"existing" | "new">(
    defaultDeckId ? "existing" : "new",
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    defaultDeckId ? String(defaultDeckId) : "",
  );
  const [newDeckName, setNewDeckName] = useState("");
  const [newDeckTopic, setNewDeckTopic] = useState("");
  const [newDeckType, setNewDeckType] = useState<DeckType>("knowledge");

  const resetState = () => {
    setPreview(null);
    setRawText("");
    setNewDeckName("");
    setNewDeckTopic("");
    if (defaultDeckId) {
      setTargetMode("existing");
      setSelectedDeckId(String(defaultDeckId));
    }
  };

  const applyPreviewResult = (res: ImportPreviewResponse, fallbackName?: string) => {
    setPreview(res);
    if (res.mapping) {
      setFrontCol(res.mapping.frontIndex);
      setBackCol(res.mapping.backIndex);
    }
    if (!defaultDeckId) {
      const suggestedName = res.deckMeta?.name || fallbackName || "Imported Deck";
      setNewDeckName(suggestedName);
      setNewDeckTopic(res.deckMeta?.topic || "Imported");
      if (res.deckMeta?.deckType) setNewDeckType(res.deckMeta.deckType);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setIsParsing(true);
    try {
      const res = await importExportService.previewFile(file);
      const baseName = file.name.replace(/\.[^.]+$/, "");
      applyPreviewResult(res, baseName);
      toast.success(`Detected ${res.totalDetected} cards from ${file.name}`);
    } catch (error: any) {
      toast.error(error?.message || "Could not parse file");
    } finally {
      setIsParsing(false);
    }
  };

  const handleParsePaste = async () => {
    if (!rawText.trim()) return;
    setIsParsing(true);
    try {
      const res = await importExportService.previewText({
        format: pasteFormat,
        rawText,
        termSeparator: termSep,
      });
      applyPreviewResult(res, "Imported Cards");
      toast.success(`Detected ${res.totalDetected} cards`);
    } catch (error: any) {
      toast.error(error?.message || "Could not parse pasted text");
    } finally {
      setIsParsing(false);
    }
  };

  const mappedCards: DraftFlashcard[] = useMemo(() => {
    if (!preview) return [];
    if (preview.rawRows && preview.columns && preview.columns.length > 0) {
      const mapping = preview.mapping;
      const hintIndex =
        mapping?.hintIndex !== null &&
        mapping?.hintIndex !== undefined &&
        mapping.hintIndex !== frontCol &&
        mapping.hintIndex !== backCol
          ? mapping.hintIndex
          : null;
      const explanationIndex =
        mapping?.explanationIndex !== null &&
        mapping?.explanationIndex !== undefined &&
        mapping.explanationIndex !== frontCol &&
        mapping.explanationIndex !== backCol
          ? mapping.explanationIndex
          : null;
      const phoneticIndex =
        mapping?.phoneticIndex !== null &&
        mapping?.phoneticIndex !== undefined &&
        mapping.phoneticIndex !== frontCol &&
        mapping.phoneticIndex !== backCol
          ? mapping.phoneticIndex
          : null;

      return preview.rawRows
        .map((row) => {
          const front = (row[frontCol] ?? "").trim().slice(0, 500);
          const back = (row[backCol] ?? "").trim().slice(0, 2000);
          if (!front || !back) return null;

          const hint =
            hintIndex !== null
              ? (row[hintIndex] ?? "").trim().slice(0, 1000) || null
              : null;
          const explanation =
            explanationIndex !== null
              ? (row[explanationIndex] ?? "").trim().slice(0, 4000) || null
              : null;
          const phonetic =
            phoneticIndex !== null
              ? (row[phoneticIndex] ?? "").trim().slice(0, 120)
              : "";

          const draft: DraftFlashcard = {
            front,
            back,
            cardType: "basic",
            difficulty: "medium",
            ...(hint ? { hint } : {}),
            ...(explanation ? { explanation } : {}),
            ...(phonetic ? { metadata: { phonetic } } : {}),
          };
          return draft;
        })
        .filter((c): c is NonNullable<typeof c> => c !== null)
        .slice(0, 500);
    }
    return preview.cards.slice(0, 500);
  }, [preview, frontCol, backCol]);

  const handleCommit = async () => {
    if (mappedCards.length === 0) return;

    if (targetMode === "existing" && !selectedDeckId) {
      toast.error("Choose a target deck");
      return;
    }
    if (targetMode === "new" && !newDeckName.trim()) {
      toast.error("Enter a deck name");
      return;
    }

    setIsSaving(true);
    try {
      const result = await importExportService.commitImport({
        ...(targetMode === "existing"
          ? { deckId: Number(selectedDeckId) }
          : {
              newDeck: {
                name: newDeckName.trim(),
                topic: newDeckTopic.trim() || "Imported",
                description: "",
                deckType: newDeckType,
              },
            }),
        cards: mappedCards.map((c) => ({
          front: c.front,
          back: c.back,
          cardType: c.cardType ?? "basic",
          difficulty: c.difficulty ?? "medium",
          hint: c.hint ?? null,
          explanation: c.explanation ?? null,
          metadata: c.metadata as Record<string, unknown> | undefined,
        })),
      });

      queryClient.invalidateQueries({ queryKey: queryKeys.decks.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.byDeck(result.deckId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.cards.due(result.deckId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.stats.all });

      toast.success(`Imported ${result.importedCount} cards`);
      onImported?.(result.deckId, result.importedCount);
      resetState();
      setOpen(false);
    } catch (error: any) {
      toast.error(error?.message || "Failed to save imported cards");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetState();
      }}
    >
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" className="h-9 rounded-lg px-3.5 text-sm">
            <Upload className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
            Import cards
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium">
            Import flashcards
          </DialogTitle>
          <DialogDescription>
            Supports CSV, TSV, JSON backups, Quizlet copy-paste, and Anki .apkg decks.
          </DialogDescription>
        </DialogHeader>

        {!preview ? (
          <div className="space-y-4">
            <div className="flex gap-1 rounded-lg border border-border bg-muted/50 p-1">
              {(["file", "paste"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSourceTab(tab)}
                  className={cn(
                    "flex-1 rounded-md py-1.5 text-xs font-medium transition-colors duration-150",
                    sourceTab === tab
                      ? "bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab === "file"
                    ? "Upload file (.csv, .tsv, .json, .apkg)"
                    : "Paste Quizlet / CSV / JSON"}
                </button>
              ))}
            </div>

            {sourceTab === "file" ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv,.tsv,.txt,.json,.apkg"
                  className="hidden"
                  onChange={handleFilePick}
                />
                <FileUp
                  className="mx-auto mb-3 h-6 w-6 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <p className="text-sm font-medium text-foreground">
                  Choose a deck export file
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Up to 10 MB · Auto-detects delimiter and column headers
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                  disabled={isParsing}
                  className="mt-4 h-9 rounded-lg text-sm"
                >
                  {isParsing ? "Parsing file…" : "Select file"}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Format</Label>
                    <select
                      value={pasteFormat}
                      onChange={(e) =>
                        setPasteFormat(e.target.value as "csv" | "quizlet" | "json")
                      }
                      className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                    >
                      <option value="quizlet">Quizlet copy-paste</option>
                      <option value="csv">CSV / TSV</option>
                      <option value="json">JSON</option>
                    </select>
                  </div>

                  {pasteFormat === "quizlet" && (
                    <div className="space-y-1">
                      <Label className="text-xs">Between term &amp; definition</Label>
                      <select
                        value={termSep}
                        onChange={(e) => setTermSep(e.target.value)}
                        className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="auto">Auto (Tab / Dash / Comma)</option>
                        <option value="\t">Tab</option>
                        <option value=" - ">Dash ( - )</option>
                        <option value=",">Comma (,)</option>
                      </select>
                    </div>
                  )}
                </div>

                <Textarea
                  rows={8}
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  placeholder={
                    pasteFormat === "quizlet"
                      ? "ephemeral\tlasting for a very short time\nresilient\table to recover quickly"
                      : pasteFormat === "csv"
                        ? "front,back\nHello,Xin chào\nThank you,Cảm ơn"
                        : '[{"front": "Question", "back": "Answer"}]'
                  }
                  className="font-mono text-xs"
                />

                <Button
                  type="button"
                  onClick={handleParsePaste}
                  disabled={!rawText.trim() || isParsing}
                  className="h-9 w-full rounded-lg text-sm"
                >
                  {isParsing ? "Parsing…" : "Preview cards"}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3.5 py-2.5 text-xs">
              <span className="font-mono tabular-nums text-foreground">
                {mappedCards.length} cards ready ({preview.sourceFormat.toUpperCase()})
                {preview.truncated && " · capped at 500"}
              </span>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="font-medium text-primary hover:underline"
              >
                Choose another source
              </button>
            </div>

            {preview.columns && preview.columns.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Front column</Label>
                  <select
                    value={frontCol}
                    onChange={(e) => setFrontCol(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    {preview.columns.map((col, idx) => (
                      <option key={idx} value={idx}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Back column</Label>
                  <select
                    value={backCol}
                    onChange={(e) => setBackCol(Number(e.target.value))}
                    className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-xs"
                  >
                    {preview.columns.map((col, idx) => (
                      <option key={idx} value={idx}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Preview table */}
            <div className="max-h-48 overflow-y-auto rounded-lg border border-border">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 border-b border-border bg-muted/70 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Front</th>
                    <th className="px-3 py-2 font-medium">Back</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {mappedCards.slice(0, 12).map((card, i) => (
                    <tr key={i}>
                      <td className="max-w-[220px] truncate px-3 py-2 font-medium">
                        {card.front}
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2 text-muted-foreground">
                        {card.back}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Destination */}
            <div className="space-y-3 rounded-lg border border-border p-4">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTargetMode("new")}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs font-medium",
                    targetMode === "new"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground",
                  )}
                >
                  Create new deck
                </button>
                <button
                  type="button"
                  onClick={() => setTargetMode("existing")}
                  disabled={decks.length === 0}
                  className={cn(
                    "rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-50",
                    targetMode === "existing"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground",
                  )}
                >
                  Add to existing deck
                </button>
              </div>

              {targetMode === "existing" ? (
                <select
                  value={selectedDeckId}
                  onChange={(e) => setSelectedDeckId(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm"
                >
                  <option value="">Select a deck…</option>
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.cardCount} cards)
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <Input
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="Deck name"
                    className="sm:col-span-2"
                  />
                  <select
                    value={newDeckType}
                    onChange={(e) => setNewDeckType(e.target.value as DeckType)}
                    className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm"
                  >
                    <option value="knowledge">Knowledge</option>
                    <option value="language">Language</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="h-9 rounded-lg text-sm"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleCommit}
                disabled={mappedCards.length === 0 || isSaving}
                className="h-9 rounded-lg text-sm font-medium"
              >
                {isSaving
                  ? "Importing…"
                  : `Import ${mappedCards.length} cards`}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
