import { stripMarkupForSpeech } from "./cloze";
import { getLocaleForLang } from "./languages";

export interface SpeakOptions {
  lang?: string | null;
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

export function isTtsSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking(): void {
  if (!isTtsSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech synthesis cancellation errors
  }
}

export function speakText(text: string, options: SpeakOptions = {}): boolean {
  if (!isTtsSupported()) return false;

  const clean = stripMarkupForSpeech(text);
  if (!clean) return false;

  stopSpeaking();

  const utterance = new SpeechSynthesisUtterance(clean);
  const locale = getLocaleForLang(options.lang);
  utterance.lang = locale;
  utterance.rate = options.rate ?? 1;

  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) {
    const exact = voices.find(
      (v) => v.lang.toLowerCase() === locale.toLowerCase(),
    );
    const prefix = locale.split("-")[0].toLowerCase();
    const partial = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix),
    );
    if (exact) utterance.voice = exact;
    else if (partial) utterance.voice = partial;
  }

  if (options.onStart) utterance.onstart = options.onStart;
  if (options.onEnd) utterance.onend = options.onEnd;
  if (options.onError) utterance.onerror = () => options.onError?.();

  window.speechSynthesis.speak(utterance);
  return true;
}
