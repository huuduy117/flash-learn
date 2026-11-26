"use client";

import { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isTtsSupported, speakText, stopSpeaking } from "@/lib/tts";
import { cn } from "@/lib/utils";

interface SpeakButtonProps {
  text: string;
  lang?: string | null;
  showSlowToggle?: boolean;
  size?: "sm" | "default";
  className?: string;
}

export function SpeakButton({
  text,
  lang,
  showSlowToggle = false,
  size = "default",
  className,
}: SpeakButtonProps) {
  const [supported, setSupported] = useState(false);
  const [speakingRate, setSpeakingRate] = useState<number | null>(null);

  useEffect(() => {
    setSupported(isTtsSupported());
    return () => {
      stopSpeaking();
    };
  }, []);

  if (!supported || !text.trim()) {
    return null;
  }

  const handleSpeak = (e: React.MouseEvent, rate: number) => {
    e.stopPropagation();
    if (speakingRate === rate) {
      stopSpeaking();
      setSpeakingRate(null);
      return;
    }

    speakText(text, {
      lang,
      rate,
      onStart: () => setSpeakingRate(rate),
      onEnd: () => setSpeakingRate(null),
      onError: () => setSpeakingRate(null),
    });
  };

  const btnHeight = size === "sm" ? "h-7 px-2 text-xs" : "h-8 px-2.5 text-xs";

  return (
    <div
      className={cn("inline-flex items-center gap-1", className)}
      onClick={(e) => e.stopPropagation()}
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className={cn(
          "rounded-lg gap-1",
          btnHeight,
          speakingRate === 1 && "bg-primary/15 text-primary",
        )}
        onClick={(e) => handleSpeak(e, 1)}
        title="Listen (1.0x)"
        aria-label="Listen to pronunciation"
      >
        <Volume2 className="h-3.5 w-3.5" />
        <span>Listen</span>
      </Button>

      {showSlowToggle && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn(
            "rounded-lg font-mono",
            btnHeight,
            speakingRate === 0.75 && "bg-primary/15 text-primary",
          )}
          onClick={(e) => handleSpeak(e, 0.75)}
          title="Listen slowly (0.75x)"
          aria-label="Listen slowly at 0.75x speed"
        >
          0.75x
        </Button>
      )}
    </div>
  );
}
