'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Play, Sparkles } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { FlashcardItem } from '@/components/flashcard-item'
import { AIInputBox } from '@/components/ai-input-box'
import { AddCardDialog } from '@/components/add-card-dialog'
import { EditCardDialog } from '@/components/edit-card-dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { deckService } from '@/services/deck.service'
import { cardService } from '@/services/card.service'
import { aiService } from '@/services/ai.service'
import { useAuth } from '@/context/auth-context'
import { useToast } from '@/hooks/use-toast'
import type { Flashcard, Deck } from '@/lib/types'

export default function DeckDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const { isAuthenticated, isInitializing } = useAuth()
  const deckId = parseInt(params.id as string)
  
  const [deck, setDeck] = useState<Deck | null>(null)
  const [cards, setCards] = useState<Flashcard[]>([])
  const [loading, setLoading] = useState(true)
  const [showAI, setShowAI] = useState(false)
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null)

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
      return
    }

    if (isInitializing) {
      return
    }

    const loadDeckAndCards = async () => {
      try {
        const [deckData, cardsData] = await Promise.all([
          deckService.getDeck(deckId),
          cardService.getCards(deckId),
        ])
        setDeck(deckData)
        setCards(cardsData)
      } catch (error: any) {
        console.error('Failed to load deck:', error)
        toast({
          title: 'Error',
          description: 'Failed to load deck',
          variant: 'destructive',
        })
        router.push('/')
      } finally {
        setLoading(false)
      }
    }

    loadDeckAndCards()
  }, [deckId, isAuthenticated, isInitializing, router, toast])

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-20 p-6">
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <p className="text-muted-foreground">Loading deck...</p>
          </div>
        </main>
      </div>
    )
  }

  if (!deck) {
    return (
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-20 p-6">
          <div className="flex flex-col items-center justify-center min-h-[60vh]">
            <h1 className="text-2xl font-bold">Deck not found</h1>
            <Button asChild className="mt-4">
              <Link href="/">Go back to dashboard</Link>
            </Button>
          </div>
        </main>
      </div>
    )
  }

  const handleAddCard = async (cardData: { front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' }) => {
    try {
      const response = await cardService.createCard({
        deckId,
        ...cardData,
      })
      const newCard = {
        id: String(response.card.id),
        ...cardData,
        deckId: String(deckId),
        createdAt: new Date(),
        repetitions: 0,
      }
      setCards([...cards, newCard])
      toast({
        title: 'Success',
        description: 'Card added successfully',
      })
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to add card',
        variant: 'destructive',
      })
    }
  }

  const handleGenerateCards = async (topic: string, count: number) => {
    try {
      const response = await aiService.generateCards({
        deckId,
        topic,
        count,
      })
      const newCards = response.cards.map((card: any) => ({
        id: String(card.id),
        front: card.front,
        back: card.back,
        deckId: String(deckId),
        createdAt: new Date(),
        difficulty: 'medium' as const,
        repetitions: 0,
      }))
      setCards([...cards, ...newCards])
      setShowAI(false)
      toast({
        title: 'Success',
        description: `Generated ${newCards.length} cards with AI`,
      })
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to generate cards',
        variant: 'destructive',
      })
    }
  }

  const handleDeleteCard = async (card: Flashcard) => {
    console.log('[DeckDetail] Deleting card id:', card.id)
    try {
      await cardService.deleteCard(parseInt(card.id))
      setCards((prev) => prev.filter((c) => c.id !== card.id))
      toast({ title: 'Success', description: 'Card deleted successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to delete card', variant: 'destructive' })
    }
  }

  const handleEditCard = async (
    card: Flashcard,
    updates: { front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' },
  ) => {
    console.log('[DeckDetail] Updating card id:', card.id, updates)
    try {
      await cardService.updateCard(parseInt(card.id), updates)
      // Update local state so UI reflects changes instantly
      setCards((prev) =>
        prev.map((c) =>
          c.id === card.id ? { ...c, ...updates } : c,
        ),
      )
      toast({ title: 'Success', description: 'Card updated successfully' })
    } catch (error: any) {
      console.error('[DeckDetail] Edit card error:', error)
      toast({ title: 'Error', description: 'Failed to update card', variant: 'destructive' })
      throw error // Re-throw so EditCardDialog keeps itself open
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      
      <main className="md:ml-20">
        <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-6">
            <Button variant="ghost" size="icon" asChild>
              <Link href="/">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Back to dashboard</span>
              </Link>
            </Button>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-foreground">{deck.name}</h1>
              <p className="text-muted-foreground">{deck.topic}</p>
            </div>
            <Badge variant="secondary" className="bg-primary/10 text-primary">
              {cards.length} cards
            </Badge>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 mb-8">
            <Button asChild className="rounded-xl" size="lg">
              <Link href={`/study/${deckId}`}>
                <Play className="mr-2 h-4 w-4" />
                Study Now
              </Link>
            </Button>
            <Button
              variant="outline"
              className="rounded-xl"
              size="lg"
              onClick={() => setShowAI(!showAI)}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Generate with AI
            </Button>
            <AddCardDialog onAdd={handleAddCard} />
          </div>

          {/* AI Input Box */}
          {showAI && (
            <div className="mb-8">
              <AIInputBox onGenerate={handleGenerateCards} />
            </div>
          )}

          {/* Cards List */}
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground">
              Flashcards ({cards.length})
            </h2>
            
            {cards.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-border p-12 text-center">
                <p className="text-muted-foreground mb-4">
                  No flashcards yet. Add your first card or generate with AI!
                </p>
                <div className="flex justify-center gap-3">
                  <AddCardDialog onAdd={handleAddCard} />
                  <Button
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setShowAI(true)}
                  >
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate with AI
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {cards.map((card) => (
                  <FlashcardItem
                    key={card.id}
                    card={card}
                    onEdit={(c) => setEditingCard(c)}
                    onDelete={handleDeleteCard}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Edit card dialog — mounts once, controlled by editingCard state */}
      <EditCardDialog
        card={editingCard}
        onClose={() => setEditingCard(null)}
        onSave={handleEditCard}
      />
    </div>
  )
}
