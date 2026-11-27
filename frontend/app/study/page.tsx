'use client'

import { useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Play } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/auth-context'
import { useDecks } from '@/hooks/use-decks'
import { useStudyStats } from '@/hooks/use-study-stats'
import { cn } from '@/lib/utils'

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

  const decks = useMemo(
    () => rawDecks.filter((deck) => (deck.cardCount || 0) > 0),
    [rawDecks]
  )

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
      <div className="min-h-screen bg-background">
        <AppSidebar />
        <main className="md:ml-60 flex min-h-screen items-center justify-center p-6">
          <p className="text-sm text-muted-foreground">Loading study queue…</p>
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />

      <main className="md:ml-60 p-6 md:p-8">
        <div className="mx-auto max-w-4xl">
          <div className="mb-8 border-b border-border pb-6">
            <h1 className="text-[28px] font-medium leading-[1.15] text-foreground">
              Study
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Choose a deck or review your combined daily spaced-repetition queue
            </p>
          </div>

          {/* Numbers-only stat strip */}
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Due today</p>
              <p
                className={cn(
                  'mt-2 text-3xl font-medium leading-none tabular-nums',
                  totalDueCards > 0 ? 'text-[var(--ink-accent)]' : 'text-foreground'
                )}
              >
                {totalDueCards}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Total cards</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {totalCards}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Studied today</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {stats?.studiedToday ?? 0}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <p className="text-xs text-muted-foreground">Day streak</p>
              <p className="mt-2 text-3xl font-medium leading-none tabular-nums text-foreground">
                {stats?.streak ?? 0}
              </p>
            </div>
          </div>

          {/* Daily Review Queue CTA */}
          {totalDueCards > 0 && (
            <Card className="mb-8 border-border bg-card shadow-none">
              <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-medium text-foreground">
                    Daily Review Queue
                  </h2>
                  <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                    Review all {totalDueCards} due card
                    {totalDueCards === 1 ? '' : 's'} across your decks in one
                    focused session.
                  </p>
                </div>
                <Button asChild className="h-9 shrink-0 rounded-lg px-4 text-sm font-medium">
                  <Link href="/study/today">
                    <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                    Study all due ({totalDueCards})
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Decks to Study */}
          <h2 className="mb-4 text-base font-medium text-foreground">
            Available decks
          </h2>

          {decks.length === 0 ? (
            <Card className="border-border shadow-none">
              <CardContent className="py-12 text-center">
                <p className="mb-4 text-sm text-muted-foreground">
                  No decks with cards available. Add flashcards to begin studying.
                </p>
                <Button asChild className="h-9 rounded-lg text-sm">
                  <Link href="/decks">Go to decks</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {decks.map((deck) => {
                const cardCount = deck.cardCount || 0
                const dueCount = deck.dueCount ?? 0

                return (
                  <Card
                    key={deck.id}
                    className="border-border shadow-none transition-colors duration-150 hover:border-foreground/20"
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="mb-1 flex items-center gap-2">
                            <span
                              className={cn(
                                'h-2 w-2 shrink-0 rounded-full',
                                dueCount > 0 ? 'bg-primary' : 'bg-muted-foreground/40'
                              )}
                            />
                            <h3 className="truncate font-medium text-foreground">
                              {deck.name}
                            </h3>
                            {deck.topic && (
                              <span className="shrink-0 rounded-md border border-border bg-muted/50 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
                                {deck.topic}
                              </span>
                            )}
                          </div>
                          <p className="pl-4 font-mono text-xs tabular-nums text-muted-foreground">
                            {dueCount > 0 ? (
                              <span className="font-medium text-[var(--ink-accent)]">
                                {dueCount} due
                              </span>
                            ) : (
                              <span>Caught up</span>
                            )}
                            {' · '}
                            {cardCount} total
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {dueCount > 0 ? (
                            <>
                              <Button asChild className="h-9 rounded-lg px-3.5 text-sm">
                                <Link href={`/study/${deck.id}`}>
                                  <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                                  Study
                                </Link>
                              </Button>
                              <Button
                                variant="outline"
                                asChild
                                className="h-9 rounded-lg px-3.5 text-sm"
                              >
                                <Link href={`/study/${deck.id}?scope=cram-all`}>
                                  Practice
                                </Link>
                              </Button>
                            </>
                          ) : (
                            <Button
                              variant="outline"
                              asChild
                              className="h-9 rounded-lg px-3.5 text-sm"
                            >
                              <Link href={`/study/${deck.id}?scope=cram-all`}>
                                <Play className="mr-1.5 h-4 w-4" strokeWidth={1.5} />
                                Cram practice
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
