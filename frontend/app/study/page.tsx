'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Play, BookOpen, Clock, Flame } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/context/auth-context'
import { useDecks } from '@/hooks/use-decks'
import { useStudyStats } from '@/hooks/use-study-stats'
import { Deck } from '@/lib/types'

export default function StudyPage() {
  const router = useRouter()
  const { isAuthenticated, isInitializing } = useAuth()
  
  const { data: rawDecks = [], isLoading: isDecksLoading } = useDecks()
  const { data: stats, isLoading: isStatsLoading } = useStudyStats()

  const loading = isInitializing || isDecksLoading || isStatsLoading

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, isInitializing, router])

  const decks = useMemo(() => rawDecks.filter((deck) => (deck.cardCount || 0) > 0), [rawDecks])

  const totalCards = useMemo(
    () => decks.reduce((sum, deck) => sum + (deck.cardCount || 0), 0),
    [decks]
  )

  const totalDueCards = useMemo(
    () =>
      stats?.totalDueCards ??
      decks.reduce((sum, deck) => sum + (deck.dueCount ?? 0), 0),
    [stats?.totalDueCards, decks]
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading study data...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60 p-4 md:p-6 lg:p-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-foreground">Study</h1>
            <p className="text-muted-foreground">
              Choose a deck to start your study session
            </p>
          </div>

          {/* Study Stats — real data from DB */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
                    <Clock className="h-5 w-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalDueCards}</p>
                    <p className="text-sm text-muted-foreground">Due today</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <BookOpen className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{totalCards}</p>
                    <p className="text-sm text-muted-foreground">Total cards</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-500/10">
                    <Play className="h-5 w-5 text-green-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.studiedToday ?? 0}</p>
                    <p className="text-sm text-muted-foreground">Cards today</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-500/10">
                    <Flame className="h-5 w-5 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{stats?.streak ?? 0}</p>
                    <p className="text-sm text-muted-foreground">Day streak</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Review Queue CTA */}
          {totalDueCards > 0 && (
            <Card className="mb-8 border-primary/30 bg-primary/5">
              <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-foreground">
                    Daily Review Queue
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Review all {totalDueCards} due card
                    {totalDueCards === 1 ? '' : 's'} across your decks in one
                    focused session.
                  </p>
                </div>
                <Button asChild className="rounded-xl shrink-0">
                  <Link href="/study/today">
                    <Play className="mr-2 h-4 w-4" />
                    Study All Due Today ({totalDueCards})
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Decks to Study */}
          <h2 className="text-lg font-semibold mb-4">Available Decks</h2>

          {decks.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground mb-4">
                  No decks with cards available. Add some flashcards to get started!
                </p>
                <Button asChild>
                  <Link href="/decks">Go to Decks</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {decks.map((deck) => {
                const cardCount = deck.cardCount || 0
                const dueCount = deck.dueCount ?? 0

                return (
                  <Card key={deck.id} className="group hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-foreground truncate">
                              {deck.name}
                            </h3>
                            {deck.topic && (
                              <Badge variant="secondary" className="shrink-0">
                                {deck.topic}
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {dueCount > 0 ? (
                              <span className="font-medium text-orange-600 dark:text-orange-400">
                                {dueCount} due
                              </span>
                            ) : (
                              <span className="text-green-600 dark:text-green-400">
                                Caught up
                              </span>
                            )}
                            {' · '}
                            {cardCount} total
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {dueCount > 0 ? (
                            <>
                              <Button asChild className="rounded-xl">
                                <Link href={`/study/${deck.id}`}>
                                  <Play className="mr-2 h-4 w-4" />
                                  Study
                                </Link>
                              </Button>
                              <Button variant="outline" asChild className="rounded-xl">
                                <Link href={`/study/${deck.id}?scope=cram-all`}>
                                  Practice
                                </Link>
                              </Button>
                            </>
                          ) : (
                            <Button variant="outline" asChild className="rounded-xl">
                              <Link href={`/study/${deck.id}?scope=cram-all`}>
                                <Play className="mr-2 h-4 w-4" />
                                Cram Practice
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
