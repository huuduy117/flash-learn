"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Lightbulb,
  Loader2,
  Scale,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { aiService } from "@/services/ai.service";
import type {
  AiExplainResponse,
  AiExplainStyle,
  DeckType,
} from "@/lib/types";

interface AiCardAssistantProps {
  cardId: number;
  deckType?: DeckType;
}

const STYLE_OPTIONS: Array<{
  id: AiExplainStyle;
  label: string;
  icon: typeof Lightbulb;
}> = [
  { id: "eli5", label: "Explain simply", icon: Lightbulb },
  { id: "examples", label: "More examples", icon: BookOpen },
  { id: "compare", label: "Compare", icon: Scale },
  { id: "mnemonic", label: "Memory tip", icon: HelpCircle },
];

export function AiCardAssistant({
  cardId,
  deckType = "knowledge",
}: AiCardAssistantProps) {
  const [open, setOpen] = useState(false);
  const [activeStyle, setActiveStyle] = useState<AiExplainStyle | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cache, setCache] = useState<Record<string, AiExplainResponse>>({});

  useEffect(() => {
    setActiveStyle(null);
    setError(null);
  }, [cardId]);

  const activeKey = activeStyle ? `${cardId}:${activeStyle}` : null;
  const result = activeKey ? cache[activeKey] : undefined;

  const handleSelectStyle = async (style: AiExplainStyle) => {
    setOpen(true);
    setActiveStyle(style);
    setError(null);

    const key = `${cardId}:${style}`;
    if (cache[key]) return;

    setLoading(true);
    try {
      const data = await aiService.explainCard(cardId, style);
      setCache((prev) => ({ ...prev, [key]: data }));
    } catch (err: any) {
      setError(err?.message || "Failed to load explanation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          type="button"
          variant={open ? "secondary" : "outline"}
          size="sm"
          className="h-8 rounded-lg gap-1.5 text-xs"
          onClick={() => setOpen((v) => !v)}
        >
          <Lightbulb className="h-4 w-4 text-muted-foreground" strokeWidth={1.5} />
          <span>AI explain</span>
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
          )}
        </Button>

        {STYLE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const isSelected = open && activeStyle === opt.id;
          return (
            <Button
              key={opt.id}
              type="button"
              variant={isSelected ? "default" : "ghost"}
              size="sm"
              className="h-8 rounded-lg gap-1.5 text-xs"
              onClick={() => handleSelectStyle(opt.id)}
              disabled={loading && activeStyle === opt.id}
            >
              <Icon className="h-4 w-4" strokeWidth={1.5} />
              <span>{opt.label}</span>
            </Button>
          );
        })}
      </div>

      {open && (
        <Card className="mt-3 rounded-xl border-border bg-card shadow-none">
          <CardContent className="space-y-3 p-4">
            {!activeStyle && (
              <p className="text-center text-xs text-muted-foreground">
                Select a mode above (
                {deckType === "language"
                  ? "Examples, Compare, or Memory tip"
                  : "Explain simply, Examples, Compare, or Memory tip"}
                ) to ask the AI tutor about this card
              </p>
            )}

            {loading && (
              <div className="flex items-center justify-center gap-2 py-4 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                <span>Generating explanation</span>
              </div>
            )}

            {!loading && error && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                {error}
              </div>
            )}

            {!loading && !error && result && (
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                  <h4 className="font-medium text-foreground">{result.title}</h4>
                  <span className="font-mono text-xs text-muted-foreground">
                    {result.model.split("/").pop()}
                  </span>
                </div>

                <p className="whitespace-pre-line leading-relaxed text-foreground/90">
                  {result.explanation}
                </p>

                {result.keyPoints.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Key takeaways
                    </p>
                    <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                      {result.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.examples.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Examples
                    </p>
                    <ul className="space-y-1.5">
                      {result.examples.map((ex, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground"
                        >
                          {ex}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
