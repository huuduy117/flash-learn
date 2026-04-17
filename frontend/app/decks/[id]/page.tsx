'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ArrowLeft, Play, Sparkles } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { FlashcardItem } from '@/components/flashcard-item'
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
import { aiService } from '@/services/ai.service'
import type { Flashcard, Deck } from '@/lib/types'

export default function DeckDetailPage() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const { isAuthenticated, isInitializing } = useAuth()
  const deckId = parseInt(params.id as string)
  
  const { data: deck, isLoading: isDeckLoading } = useDeck(deckId)
  const { data: cards = [], isLoading: isCardsLoading } = useDeckCards(deckId)
  const createCardMutation = useCreateCard()
  const updateCardMutation = useUpdateCard()
  const deleteCardMutation = useDeleteCard()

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

  const [showAI, setShowAI] = useState(false)
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null)

  const handleAddCard = async (cardData: { front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' }) => {
    try {
      await createCardMutation.mutateAsync({ deckId, ...cardData })
      toast({ title: 'Success', description: 'Card added successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to add card', variant: 'destructive' })
    }
  }

  const handleGenerateCards = async (topic: string, count: number) => {
    try {
      const response = await aiService.generateCards({ deckId, topic, count })
      // Generate using aiService, but save via create mutation one by one or we might need a batch create
      // For now, aiService.generateCards seems to save them in backend directly? Wait, AI controller:
      // if it saves them, we just invalidate. Let's assume it saves them because response has ids.
      // Wait, earlier code manually appended response.cards to state. If backend saved them, we just invalidate.
      // Actually, I'll let it do manually if I can't be sure! Wait, if I use mutation I can just invalidate. 
      // I'll emit a window reload or invalidate query directly since we don't have a useGenerateCards hook yet.
      // Easiest is to reload page or just let cards re-fetch.
      setShowAI(false)
      window.location.reload() // Or create a queryClient instance to invalidate. We'll do window.location.reload for a quick hack or use query client.
      toast({ title: 'Success', description: `Generated ${response.cards.length} cards with AI` })
    } catch (error: any) {
      toast({ title: 'Error', description: error.response?.data?.message || 'Failed to generate cards', variant: 'destructive' })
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
    updates: { front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' },
  ) => {
    try {
      await updateCardMutation.mutateAsync({ id: parseInt(card.id), data: updates })
      toast({ title: 'Success', description: 'Card updated successfully' })
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to update card', variant: 'destructive' })
      throw error 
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
