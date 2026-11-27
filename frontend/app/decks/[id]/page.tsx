"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Bot, Download, Play, Sparkles } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { FlashcardItem } from "@/components/flashcard-item";
import { ImportDeckDialog } from "@/components/import-deck-dialog";
import { importExportService } from "@/services/import-export.service";
import type { CardFormPayload } from "@/components/add-card-dialog";
import dynamic from "next/dynamic";

const AIInputBox = dynamic(() =>
  import("@/components/ai-input-box").then((mod) => mod.AIInputBox),
);
const AddCardDialog = dynamic(() =>
  import("@/components/add-card-dialog").then((mod) => mod.AddCardDialog),
);
const EditCardDialog = dynamic(() =>
  import("@/components/edit-card-dialog").then((mod) => mod.EditCardDialog),
);
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/auth-context";
import { useToast } from "@/hooks/use-toast";
import { useDeck } from "@/hooks/use-deck";
import {
  useDeckCards,
  useCreateCard,
  useUpdateCard,
  useDeleteCard,
} from "@/hooks/use-cards";
import { cn } from "@/lib/utils";
import type { Flashcard } from "@/lib/types";

export default function DeckDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const { isAuthenticated, isInitializing } = useAuth();
  const deckId = parseInt(params.id as string);

  const { data: deck, isLoading: isDeckLoading } = useDeck(deckId);
  const { data: cards = [], isLoading: isCardsLoading } = useDeckCards(deckId);
  const createCardMutation = useCreateCard();
  const updateCardMutation = useUpdateCard();
  const deleteCardMutation = useDeleteCard();
  const [showAI, setShowAI] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);

  const loading = isInitializing || isDeckLoading || isCardsLoading;

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 p-6">
          <div className="flex min-h-[60vh] flex-col items-center justify-center">
            <p className="text-sm text-muted-foreground">Loading deck</p>
          </div>
        </main>
      </div>
    );
  }

  if (!deck) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 p-6">
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
            <h1 className="text-2xl font-medium">Deck not found</h1>
            <Button asChild className="h-9 rounded-lg">
              <Link href="/">Back to library</Link>
            </Button>
          </div>
        </main>
      </div>
    );
  }

  const handleAddCard = async (cardData: CardFormPayload) => {
    try {
      await createCardMutation.mutateAsync({ deckId, ...cardData });
      toast({ title: "Card added" });
    } catch (error: any) {
      toast({
        title: "Failed to add card",
        description:
          error.response?.data?.message || error.message || "Please try again",
        variant: "destructive",
      });
    }
  };

  const handleDeleteCard = async (card: Flashcard) => {
    try {
      await deleteCardMutation.mutateAsync(parseInt(card.id));
      toast({ title: "Card deleted" });
    } catch {
      toast({
        title: "Failed to delete card",
        variant: "destructive",
      });
    }
  };

  const handleEditCard = async (
    card: Flashcard,
    updates: CardFormPayload,
  ) => {
    try {
      await updateCardMutation.mutateAsync({
        id: parseInt(card.id),
        data: updates,
      });
      toast({ title: "Card updated" });
    } catch (error) {
      toast({
        title: "Failed to update card",
        variant: "destructive",
      });
      throw error;
    }
  };

  const isLanguage = deck.deckType === "language";
  const trackLabel = isLanguage
    ? deck.targetLang
      ? `${deck.targetLang.toUpperCase()}${deck.sourceLang ? ` → ${deck.sourceLang.toUpperCase()}` : ""}`
      : "Language"
    : "Knowledge";

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60">
        <div className="mx-auto max-w-4xl p-6 md:p-8">
          {/* Header */}
          <div className="mb-6 flex items-start gap-4 border-b border-border pb-6">
            <Button
              variant="ghost"
              size="icon"
              asChild
              className="mt-0.5 h-9 w-9 rounded-lg"
            >
              <Link href="/">
                <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                <span className="sr-only">Back to library</span>
              </Link>
            </Button>

            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      isLanguage ? "bg-primary" : "bg-muted-foreground",
                    )}
                  />
                  {trackLabel}
                </span>
                {deck.level && <span>· {deck.level}</span>}
                {(deck.tags ?? []).map((tag) => (
                  <span key={tag}>#{tag}</span>
                ))}
              </div>
              <h1 className="text-2xl font-medium text-foreground">
                {deck.name}
              </h1>
              {deck.topic && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {deck.topic}
                </p>
              )}
            </div>

            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
              {cards.length} cards
            </span>
          </div>

          {/* Actions */}
          <div className="mb-8 flex flex-wrap gap-2">
            <Button asChild className="h-9 rounded-lg px-4 text-sm font-medium">
              <Link href={`/study/${deckId}`}>
                <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                Study
              </Link>
            </Button>
            {cards.length > 0 && (
              <>
                <Button
                  variant="outline"
                  asChild
                  className="h-9 rounded-lg px-4 text-sm font-medium"
                >
                  <Link href={`/study/${deckId}?mode=quiz&scope=cram-all`}>
                    Quiz
                  </Link>
                </Button>
                <Button
                  variant="outline"
                  asChild
                  className="h-9 rounded-lg px-4 text-sm font-medium"
                >
                  <Link href={`/study/${deckId}?scope=cram-all`}>
                    Cram all
                  </Link>
                </Button>
              </>
            )}
            <Button
              variant={showAI ? "secondary" : "outline"}
              className="h-9 rounded-lg px-4 text-sm font-medium"
              onClick={() => setShowAI(!showAI)}
            >
              <Sparkles className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
              AI studio
            </Button>
            <Button
              variant="outline"
              asChild
              className="h-9 rounded-lg px-4 text-sm font-medium"
            >
              <Link href={`/decks/${deckId}/coach`}>
                <Bot className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                AI coach
              </Link>
            </Button>
            <AddCardDialog deckType={deck.deckType} onAdd={handleAddCard} />
            <ImportDeckDialog defaultDeckId={deckId} />
            {cards.length > 0 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-lg px-3.5 text-sm font-medium"
                  onClick={() =>
                    importExportService
                      .downloadDeckExport(deckId, "csv", deck.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "deck")
                      .catch((err) =>
                        toast({
                          title: "Export failed",
                          description: err.message,
                          variant: "destructive",
                        }),
                      )
                  }
                >
                  <Download className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                  Export CSV
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 rounded-lg px-3.5 text-sm font-medium"
                  onClick={() =>
                    importExportService
                      .downloadDeckExport(deckId, "json", deck.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "deck")
                      .catch((err) =>
                        toast({
                          title: "Export failed",
                          description: err.message,
                          variant: "destructive",
                        }),
                      )
                  }
                >
                  Export JSON
                </Button>
              </>
            )}
          </div>

          {/* AI Input Box */}
          {showAI && (
            <div className="mb-8">
              <AIInputBox
                deckId={deckId}
                deckType={deck.deckType}
                onSaved={() => setShowAI(false)}
              />
            </div>
          )}

          {/* Cards List */}
          <div className="space-y-3">
            <h2 className="text-base font-medium text-foreground">
              Cards ({cards.length})
            </h2>

            {cards.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <p className="mb-4 text-sm text-muted-foreground">
                  No cards yet. Add one manually or draft from notes with AI studio.
                </p>
                <div className="flex justify-center gap-2">
                  <AddCardDialog
                    deckType={deck.deckType}
                    onAdd={handleAddCard}
                  />
                  <Button
                    variant="outline"
                    className="h-9 rounded-lg px-4 text-sm font-medium"
                    onClick={() => setShowAI(true)}
                  >
                    AI studio
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {cards.map((card) => (
                  <FlashcardItem
                    key={card.id}
                    card={card}
                    deckType={deck.deckType}
                    targetLang={deck.targetLang}
                    onEdit={(c) => setEditingCard(c)}
                    onDelete={handleDeleteCard}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <EditCardDialog
        card={editingCard}
        deckType={deck.deckType}
        onClose={() => setEditingCard(null)}
        onSave={handleEditCard}
      />
    </div>
  );
}
