"use client";

import React from "react";
import { parseClozeSegments } from "@/lib/cloze";
import { cn } from "@/lib/utils";

export type ClozeMode = "mask" | "reveal" | "raw";

interface RichContentProps {
  content: string;
  clozeMode?: ClozeMode;
  className?: string;
}

const MATH_SYMBOLS: Record<string, string> = {
  "\\alpha": "α",
  "\\beta": "β",
  "\\gamma": "γ",
  "\\delta": "δ",
  "\\theta": "θ",
  "\\lambda": "λ",
  "\\mu": "μ",
  "\\pi": "π",
  "\\sigma": "σ",
  "\\phi": "φ",
  "\\omega": "ω",
  "\\Sigma": "Σ",
  "\\sum": "∑",
  "\\prod": "∏",
  "\\sqrt": "√",
  "\\leq": "≤",
  "\\geq": "≥",
  "\\neq": "≠",
  "\\approx": "≈",
  "\\rightarrow": "→",
  "\\leftarrow": "←",
  "\\Rightarrow": "⇒",
  "\\infty": "∞",
  "\\times": "×",
  "\\div": "÷",
  "\\pm": "±",
  "\\cdot": "·",
  "\\in": "∈",
  "\\forall": "∀",
  "\\exists": "∃",
};

function formatMathText(expr: string): string {
  let out = expr.trim();
  for (const [cmd, sym] of Object.entries(MATH_SYMBOLS)) {
    out = out.split(cmd).join(sym);
  }
  out = out.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)");
  out = out.replace(/\^\{([^}]+)\}/g, "^($1)");
  out = out.replace(/_\{([^}]+)\}/g, "_($1)");
  return out;
}

function renderInlineFormatting(
  text: string,
  keyPrefix: string,
): React.ReactNode[] {
  // Match inline code, $$...$$, $...$, **bold**, *italic*
  const tokenRegex =
    /(`[^`]+`|\$\$[\s\S]+?\$\$|\$[^$\n]+\$|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;
  const nodes: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIdx++}`;

    if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.875em] text-foreground"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("$$") && token.endsWith("$$")) {
      nodes.push(
        <span
          key={key}
          className="mx-0.5 inline-block rounded bg-muted/60 px-1.5 py-0.5 font-serif italic text-foreground"
        >
          {formatMathText(token.slice(2, -2))}
        </span>,
      );
    } else if (token.startsWith("$") && token.endsWith("$")) {
      nodes.push(
        <span
          key={key}
          className="mx-0.5 inline-block font-serif italic text-foreground"
        >
          {formatMathText(token.slice(1, -1))}
        </span>,
      );
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-foreground">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

function renderWithCloze(
  text: string,
  clozeMode: ClozeMode,
  keyPrefix: string,
): React.ReactNode[] {
  const segments = parseClozeSegments(text);
  return segments.map((seg, idx) => {
    const segKey = `${keyPrefix}-seg-${idx}`;
    if (seg.type === "text") {
      return (
        <React.Fragment key={segKey}>
          {renderInlineFormatting(seg.content, segKey)}
        </React.Fragment>
      );
    }

    if (clozeMode === "mask") {
      return (
        <span
          key={segKey}
          className="mx-0.5 inline-flex items-center rounded-md border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-sm font-semibold text-primary"
        >
          [{seg.hint || "..."}]
        </span>
      );
    }

    if (clozeMode === "reveal") {
      return (
        <span
          key={segKey}
          className="mx-0.5 inline-flex items-center rounded-md border border-primary/30 bg-primary/15 px-2 py-0.5 font-semibold text-primary"
        >
          {seg.answer}
        </span>
      );
    }

    return (
      <span
        key={segKey}
        className="mx-0.5 inline-flex items-center rounded border-b-2 border-dashed border-primary/50 px-1 font-medium text-primary"
      >
        {seg.answer}
      </span>
    );
  });
}

function renderTextBlocks(
  block: string,
  clozeMode: ClozeMode,
  keyPrefix: string,
): React.ReactNode {
  const lines = block.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const cls =
        level === 1
          ? "text-lg font-bold"
          : level === 2
            ? "text-base font-semibold"
            : "text-sm font-semibold";
      elements.push(
        <p key={`${keyPrefix}-h-${i}`} className={cls}>
          {renderWithCloze(headingMatch[2], clozeMode, `${keyPrefix}-h-${i}`)}
        </p>,
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (line.startsWith("> ")) {
      elements.push(
        <blockquote
          key={`${keyPrefix}-bq-${i}`}
          className="border-l-2 border-primary/40 pl-3 italic text-muted-foreground"
        >
          {renderWithCloze(line.slice(2), clozeMode, `${keyPrefix}-bq-${i}`)}
        </blockquote>,
      );
      i += 1;
      continue;
    }

    // Bullet list
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ""));
        i += 1;
      }
      elements.push(
        <ul
          key={`${keyPrefix}-ul-${i}`}
          className="list-disc pl-5 space-y-1 text-left"
        >
          {items.map((item, idx) => (
            <li key={idx}>
              {renderWithCloze(item, clozeMode, `${keyPrefix}-ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\d+\.\s+/, ""));
        i += 1;
      }
      elements.push(
        <ol
          key={`${keyPrefix}-ol-${i}`}
          className="list-decimal pl-5 space-y-1 text-left"
        >
          {items.map((item, idx) => (
            <li key={idx}>
              {renderWithCloze(item, clozeMode, `${keyPrefix}-ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    elements.push(
      <p key={`${keyPrefix}-p-${i}`} className="whitespace-pre-wrap break-words">
        {renderWithCloze(line, clozeMode, `${keyPrefix}-p-${i}`)}
      </p>,
    );
    i += 1;
  }

  return <>{elements}</>;
}

export function RichContent({
  content,
  clozeMode = "raw",
  className,
}: RichContentProps) {
  if (!content) return null;

  const parts = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className={cn("space-y-2 leading-relaxed", className)}>
      {parts.map((part, idx) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const inner = part.slice(3, -3);
          const firstNewline = inner.indexOf("\n");
          const lang =
            firstNewline > 0 ? inner.slice(0, firstNewline).trim() : "";
          const code =
            firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={`code-${idx}`}
              className="rounded-xl border border-border bg-muted/70 text-left overflow-hidden"
            >
              {lang && (
                <div className="border-b border-border/60 bg-muted px-3 py-1 text-[11px] font-mono uppercase text-muted-foreground">
                  {lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3 text-xs sm:text-sm font-mono text-foreground">
                <code>{code.trimEnd()}</code>
              </pre>
            </div>
          );
        }

        if (!part.trim()) return null;

        return (
          <React.Fragment key={`txt-${idx}`}>
            {renderTextBlocks(part, clozeMode, `blk-${idx}`)}
          </React.Fragment>
        );
      })}
    </div>
  );
}
