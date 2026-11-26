'use client'

import { useState, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Brain, Languages, Play, Sparkles } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { FlashcardItem } from '@/components/flashcard-item'
import type { CardFormPayload } from '@/components/add-card-dialog'
import dynamic from 'next/dynamic'

const AIInputBox = dynamic(() => import('@/components/ai-input-box').then(mod => mod.AIInputBox))
const AddCardDialog = dynamic(() => import('@/components/add-card-dialog').then(mod => mod.AddCardDialog))
const EditCardDialog = dynamic(() => import('@/components/edit-card-dialog').then(mod => mod.EditCardDialog))
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/context/auth-context'
import { useToast } from '@/hooks/use-toast'
import { useDeck } from '@/hooks/use-deck'
import { useDeckCards, useCreateCard, useUpdateCard, useDeleteCard } from '@/hooks/use-cards'
import { queryKeys } from '@/lib/query-keys'
import { aiService } from '@/services/ai.service'
import type { Flashcard } from '@/lib/types'

export default function DeckDetailPage() {
  const params = useParams()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const { isAuthenticated, isInitializing } = useAuth()
  const deckId = parseInt(params.id as string)
  
  const { data: deck, isLoading: isDeckLoading } = useDeck(deckId)
  const { data: cards = [], isLoading: isCardsLoading } = useDeckCards(deckId)
  const createCardMutation = useCreateCard()
  const updateCardMutation = useUpdateCard()
  const deleteCardMutation = useDeleteCard()
  const [showAI, setShowAI] = useState(false)
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null)

  const loading = isInitializing || isDeckLoading || isCardsLoading

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, isInitializing, router])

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

  const handleAddCard = async (cardData: CardFormPayload) => {
    try {
      await createCardMutation.mutateAsync({ deckId, ...cardData })
      toast({ title: 'Success', description: 'Card added successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to add card', variant: 'destructive' })
    }
  }

  const handleGenerateCards = async (topic: string, count: number) => {
    try {
      const response = await aiService.generateCards({ deckId, topic, count })
      // Backend saves generated cards directly — refresh this deck's card
      // list + due queue from the response without reloading the page.
      if (response.cards?.length) {
        const mapped: Flashcard[] = response.cards.map((c) => ({
          id: String(c.id),
          deckId: String(c.deckId),
          front: c.front,
          back: c.back,
          cardType: c.cardType,
          hint: c.hint ?? null,
          explanation: c.explanation ?? null,
          imageUrl: c.imageUrl ?? null,
          audioUrl: c.audioUrl ?? null,
          metadata: c.metadata,
          difficulty: c.difficulty as Flashcard['difficulty'],
          repetitions: c.repetitions,
          easeFactor: c.easeFactor,
          intervalDays: c.intervalDays,
          lapses: c.lapses,
          state: c.state,
          nextReview: c.nextReview ? new Date(c.nextReview) : undefined,
          createdAt: new Date(c.createdAt),
        }))
        queryClient.setQueryData<Flashcard[]>(
          queryKeys.cards.byDeck(deckId),
          (old) => [...(old ?? []), ...mapped],
        )
        queryClient.invalidateQueries({
          queryKey: queryKeys.cards.byDeck(deckId),
        })
        queryClient.invalidateQueries({
          queryKey: queryKeys.cards.due(deckId),
        })
        queryClient.invalidateQueries({
          queryKey: queryKeys.decks.detail(deckId),
        })
        queryClient.invalidateQueries({ queryKey: queryKeys.decks.list() })
      }
      setShowAI(false)
      toast({ title: 'Success', description: `Generated ${response.cards.length} cards with AI` })
    } catch (error: any) {
      toast({ title: 'Error', description: error.response?.data?.message || error.message || 'Failed to generate cards', variant: 'destructive' })
    }
  }

  const handleDeleteCard = async (card: Flashcard) => {
    try {
      await deleteCardMutation.mutateAsync(parseInt(card.id))
      toast({ title: 'Success', description: 'Card deleted successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to delete card', variant: 'destructive' })
    }
  }

  const handleEditCard = async (
    card: Flashcard,
    updates: CardFormPayload,
  ) => {
    try {
      await updateCardMutation.mutateAsync({ id: parseInt(card.id), data: updates })
      toast({ title: 'Success', description: 'Card updated successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to update card', variant: 'destructive' })
      throw error 
    }
  }

  const isLanguage = deck.deckType === 'language'

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      
      <main className="md:ml-20">
        <div className="p-4 md:p-6 lg:p-8 max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-start gap-4 mb-6">
            <Button variant="ghost" size="icon" asChild className="mt-0.5">
              <Link href="/">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Back to dashboard</span>
              </Link>
            </Button>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <Badge
                  variant="secondary"
                  className={
                    isLanguage
                      ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 gap-1'
                      : 'bg-purple-500/10 text-purple-600 dark:text-purple-400 gap-1'
                  }
                >
                  {isLanguage ? <Languages className="h-3 w-3" /> : <Brain className="h-3 w-3" />}
                  <span>
                    {isLanguage
                      ? deck.targetLang
                        ? `${deck.targetLang.toUpperCase()}${deck.sourceLang ? ` → ${deck.sourceLang.toUpperCase()}` : ''}`
                        : 'Language'
                      : 'Knowledge'}
                  </span>
                </Badge>
                {deck.level && <Badge variant="outline">{deck.level}</Badge>}
                {(deck.tags ?? []).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <h1 className="text-2xl font-bold text-foreground">{deck.name}</h1>
              <p className="text-muted-foreground">{deck.topic}</p>
            </div>
            <Badge variant="secondary" className="bg-primary/10 text-primary shrink-0">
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
            {cards.length > 0 && (
              <>
                <Button variant="outline" asChild className="rounded-xl" size="lg">
                  <Link href={`/study/${deckId}?mode=quiz&scope=cram-all`}>
                    Quiz
                  </Link>
                </Button>
                <Button variant="outline" asChild className="rounded-xl" size="lg">
                  <Link href={`/study/${deckId}?scope=cram-all`}>
                    Cram All
                  </Link>
                </Button>
              </>
            )}
            <Button
              variant="outline"
              className="rounded-xl"
              size="lg"
              onClick={() => setShowAI(!showAI)}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              Generate with AI
            </Button>
            <AddCardDialog deckType={deck.deckType} onAdd={handleAddCard} />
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
                  <AddCardDialog deckType={deck.deckType} onAdd={handleAddCard} />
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

      {/* Edit card dialog — mounts once, controlled by editingCard state */}
      <EditCardDialog
        card={editingCard}
        deckType={deck.deckType}
        onClose={() => setEditingCard(null)}
        onSave={handleEditCard}
      />
    </div>
  )
}
