"use client";

import { useState, useEffect } from "react";
import { Copy, Check, ChevronUp, ChevronDown, UserSquare2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface DemoAccountCardProps {
  onFill: (email: string, pass: string) => void;
}

const DEMO_ACCOUNTS = [
  { label: "Demo User 1", email: "user@example.com", pass: "password123" },
  { label: "Demo User 2", email: "test@example.com", pass: "password123" },
];

export function DemoAccountCard({ onFill }: DemoAccountCardProps) {
  const [isMinimized, setIsMinimized] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Only show if the environment variable is explicitly "true" (or we can fallback to true in dev if desired)
    // Here we check if NEXT_PUBLIC_SHOW_DEMO is true or if it's undefined (to show it during development by default).
    const showDemo = process.env.NEXT_PUBLIC_SHOW_DEMO !== "false";
    if (showDemo) {
      setIsVisible(true);
    }
  }, []);

  if (!isVisible) return null;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (isMinimized) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="default"
              size="icon"
              className="fixed bottom-6 right-6 h-12 w-12 rounded-full shadow-lg z-50 transition-all duration-200 hover:shadow-xl"
              onClick={() => setIsMinimized(false)}
            >
              <UserSquare2 className="h-6 w-6" />
              <span className="sr-only">Open Demo Accounts</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">
            <p>For HR testing only</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <Card className="fixed bottom-6 right-6 w-80 shadow-2xl z-50 transition-all duration-300 ease-in-out origin-bottom-right">
      <CardHeader className="p-4 pb-2 flex flex-row items-center justify-between border-b">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <UserSquare2 className="h-4 w-4 text-primary" />
          Demo Accounts
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-muted text-[10px] cursor-help">
                  i
                </span>
              </TooltipTrigger>
              <TooltipContent>
                <p>For HR testing only</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 rounded-md hover:bg-muted"
          onClick={() => setIsMinimized(true)}
        >
          <ChevronDown className="h-4 w-4" />
          <span className="sr-only">Minimize</span>
        </Button>
      </CardHeader>
      <CardContent className="p-4 grid gap-4">
        {DEMO_ACCOUNTS.map((acc, idx) => (
          <div
            key={idx}
            className="group flex flex-col gap-2 p-3 rounded-lg border bg-card hover:border-primary/50 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {acc.label}
              </span>
              <Button
                variant="secondary"
                size="sm"
                className="h-7 text-xs px-2 rounded-md bg-primary/10 text-primary hover:bg-primary/20"
                onClick={() => onFill(acc.email, acc.pass)}
              >
                <Wand2 className="mr-1 h-3 w-3" />
                Auto Fill
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
              <div className="text-sm font-medium truncate">{acc.email}</div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => handleCopy(acc.email, `email-${idx}`)}
                title="Copy Email"
              >
                {copiedId === `email-${idx}` ? (
                  <Check className="h-3 w-3 text-green-500" />
                ) : (
                  <Copy className="h-3 w-3 text-muted-foreground" />
                )}
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_auto] gap-2 items-center">
              <div className="text-sm font-mono text-muted-foreground truncate">
                ••••••••
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => handleCopy(acc.pass, `pass-${idx}`)}
                title="Copy Password"
              >
                {copiedId === `pass-${idx}` ? (
                  <Check className="h-3 w-3 text-green-500" />
                ) : (
                  <Copy className="h-3 w-3 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
