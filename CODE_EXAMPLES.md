# Code Examples - Integration Guide

## 📋 TABLE OF CONTENTS

1. Using New Hooks
2. Error Handling in Components
3. Toast Notifications
4. Optimistic Updates
5. Component Examples

---

## 1️⃣ USING NEW HOOKS

### Example 1: Decks Page with Hook

**Before:**

```tsx
const [decks, setDecks] = useState<Deck[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const loadDecks = async () => {
    try {
      const fetchedDecks = await deckService.getDecks();
      setDecks(fetchedDecks);
    } catch (error) {
      console.error("Failed to load decks:", error);
      setDecks([]);
    } finally {
      setLoading(false);
    }
  };
  loadDecks();
}, [isAuthenticated, router]);

const handleDeleteDeck = async (deckId: string | number) => {
  try {
    await deckService.deleteDeck(Number(deckId));
    setDecks((prev) => prev.filter((d) => String(d.id) !== String(deckId)));
  } catch (error) {
    console.error("Failed to delete deck:", error);
  }
};
```

**After (Using Hook):**

```tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";
import { useDecks } from "@/hooks/use-decks";
import { useToast } from "@/hooks/use-toast";

export default function DecksPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { decks, loading, error, fetchDecks, deleteDeck } = useDecks();
  const { toast } = useToast();

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    fetchDecks();
  }, [isAuthenticated, fetchDecks, router]);

  const handleDeleteDeck = async (deckId: string | number) => {
    try {
      await deleteDeck(Number(deckId));
      toast({
        title: "Success",
        description: "Deck deleted successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete deck",
        variant: "destructive",
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Loading...
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-destructive">{error}</div>
      </div>
    );
  }

  return (
    <div>
      {decks.map((deck) => (
        <DeckCard
          key={deck.id}
          deck={deck}
          onDelete={() => handleDeleteDeck(deck.id)}
        />
      ))}
    </div>
  );
}
```

**Benefits:**

- Cleaner, more readable code
- Automatic error handling
- Built-in optimistic updates
- Single source of truth for state

---

### Example 2: Cards in Study Page

**New Hook Usage:**

```tsx
"use client";

import { useEffect } from "react";
import { useCards } from "@/hooks/use-cards";
import { useToast } from "@/hooks/use-toast";

export default function StudyPage({ params }: { params: { id: string } }) {
  const deckId = Number(params.id);
  const { cards, loading, error, fetchCards, reviewCard, deleteCard } =
    useCards(deckId);
  const { toast } = useToast();

  useEffect(() => {
    fetchCards();
  }, [deckId, fetchCards]);

  const handleCardReview = async (
    cardId: number,
    difficulty: "easy" | "medium" | "hard",
  ) => {
    try {
      await reviewCard(cardId, difficulty);
      toast({
        title: "Recorded",
        description: `Card difficulty updated to ${difficulty}`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleDeleteCard = async (cardId: number) => {
    try {
      await deleteCard(cardId);
      toast({
        title: "Deleted",
        description: "Card removed successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div>
      {loading && <LoadingSpinner />}
      {error && <ErrorBanner message={error} />}
      {cards.map((card) => (
        <StudyCard
          key={card.id}
          card={card}
          onReview={handleCardReview}
          onDelete={handleDeleteCard}
        />
      ))}
    </div>
  );
}
```

---

## 2️⃣ ERROR HANDLING IN COMPONENTS

### Proper Error Handling Pattern

```tsx
import { getErrorMessage } from "@/lib/error-handler";

async function handleOperation() {
  try {
    const result = await someService.operation();
    // Handle success
    toast({
      title: "Success",
      description: "Operation completed",
    });
  } catch (error: any) {
    // Get user-friendly message
    const message = getErrorMessage(error);

    // Show toast
    toast({
      title: "Error",
      description: message,
      variant: "destructive",
    });

    // Log error code for debugging
    console.error("Error code:", error?.response?.data?.code);
  }
}
```

### Error-Specific Handling

```tsx
import {
  getErrorMessage,
  isAuthError,
  isValidationError,
  isNotFoundError,
} from "@/lib/error-handler";

try {
  await deckService.updateDeck(id, data);
} catch (error) {
  if (isAuthError(error)) {
    router.push("/login");
  } else if (isValidationError(error)) {
    toast({
      title: "Invalid Input",
      description: getErrorMessage(error),
      variant: "destructive",
    });
  } else if (isNotFoundError(error)) {
    router.push("/decks");
  } else {
    toast({
      title: "Error",
      description: getErrorMessage(error),
      variant: "destructive",
    });
  }
}
```

---

## 3️⃣ TOAST NOTIFICATIONS

### Basic Usage

```tsx
const { toast } = useToast();

// Success
toast({
  title: "Success",
  description: "Deck created successfully",
});

// Error
toast({
  title: "Error",
  description: "Failed to create deck",
  variant: "destructive",
});

// Info
toast({
  title: "Info",
  description: "Please wait while we generate cards...",
  variant: "default",
});
```

### With Promises

```tsx
const { toast } = useToast();

// Show loading, then hide after promise
const loadingToast = toast({
  title: "Loading...",
  description: "Generating cards with AI...",
});

try {
  await aiService.generateCards(data);
  toast({
    title: "Success!",
    description: "5 cards generated successfully",
  });
} catch (error) {
  toast({
    title: "Error",
    description: getErrorMessage(error),
    variant: "destructive",
  });
}
```

---

## 4️⃣ OPTIMISTIC UPDATES

### Optimistic Deck Delete

```tsx
const handleDeleteDeck = async (deckId: number) => {
  // 1. Show optimistic UI (card disappears immediately)
  const previousDecks = decks;
  const optimisticDecks = decks.filter((d) => Number(d.id) !== deckId);
  setDecks(optimisticDecks);

  try {
    // 2. Make API call
    await deckService.deleteDeck(deckId);

    // 3. Show success
    toast({ title: "Success", description: "Deck deleted" });
  } catch (error) {
    // 4. Rollback on error
    setDecks(previousDecks);
    toast({
      title: "Error",
      description: getErrorMessage(error),
      variant: "destructive",
    });
  }
};

// Or use the hook which handles this automatically:
const { deleteDeck } = useDecks();
const handleDelete = async (id: number) => {
  try {
    await deleteDeck(id); // Hook does optimistic update
    toast({ title: "Deleted" });
  } catch (error) {
    toast({
      title: "Error",
      description: getErrorMessage(error),
      variant: "destructive",
    });
  }
};
```

---

## 5️⃣ COMPONENT EXAMPLES

### Complete Deck Edit Dialog

```tsx
"use client";

import { useState } from "react";
import { useDecks } from "@/hooks/use-decks";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Deck } from "@/lib/types";

interface EditDeckDialogProps {
  deck: Deck | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EditDeckDialog({
  deck,
  open,
  onOpenChange,
}: EditDeckDialogProps) {
  const { updateDeck } = useDecks();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: deck?.name || "",
    topic: deck?.topic || "",
    description: deck?.description || "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast({
        title: "Validation Error",
        description: "Deck name is required",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      await updateDeck(Number(deck?.id), formData);
      toast({
        title: "Success",
        description: "Deck updated successfully",
      });
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Deck</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Deck Name</label>
            <Input
              value={formData.name}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, name: e.target.value }))
              }
              placeholder="Enter deck name"
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="text-sm font-medium">Topic</label>
            <Input
              value={formData.topic}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, topic: e.target.value }))
              }
              placeholder="e.g., Computer Science"
              disabled={isLoading}
            />
          </div>

          <div>
            <label className="text-sm font-medium">Description</label>
            <Textarea
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Add a description"
              disabled={isLoading}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

### AI Card Generation Component

```tsx
"use client";

import { useState } from "react";
import { aiService } from "@/services/ai.service";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

interface GenerateCardsDialogProps {
  deckId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function GenerateCardsDialog({
  deckId,
  open,
  onOpenChange,
  onSuccess,
}: GenerateCardsDialogProps) {
  const { toast } = useToast();
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(5);
  const [isLoading, setIsLoading] = useState(false);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!topic.trim()) {
      toast({
        title: "Error",
        description: "Please enter a topic",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await aiService.generateCards({
        deckId,
        topic: topic.trim(),
        count,
      });

      toast({
        title: "Success! 🎉",
        description: `Generated ${response.generatedCount} cards with AI`,
      });

      setTopic("");
      setCount(5);
      onOpenChange(false);
      onSuccess?.();
    } catch (error: any) {
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate Cards with AI</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleGenerate} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Topic</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Machine Learning Basics"
              disabled={isLoading}
              maxLength={200}
            />
            <p className="text-xs text-muted-foreground mt-1">
              {topic.length}/200 characters
            </p>
          </div>

          <div>
            <label className="text-sm font-medium">Number of Cards</label>
            <div className="flex gap-2">
              {[3, 5, 10, 15, 20].map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={count === n ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCount(n)}
                  disabled={isLoading}
                >
                  {n}
                </Button>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? "Generating..." : "Generate Cards"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

---

## 📌 SUMMARY

**Always use:**

1. ✅ Hooks (`useDecks`, `useCards`) for state management
2. ✅ `getErrorMessage()` for error extraction
3. ✅ Toast notifications for user feedback
4. ✅ Try-catch for error handling
5. ✅ Optimistic updates for better UX

**Never:**

1. ❌ Direct fetch calls (use services)
2. ❌ Generic console.error
3. ❌ Silent failures
4. ❌ Unvalidated user inputs
5. ❌ Multiple state sources of truth
