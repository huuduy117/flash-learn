'use client'

import { useEffect, useState } from 'react'
import { Lightbulb, RotateCcw } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SpeakButton } from '@/components/speak-button'
import { RichContent } from '@/components/rich-content'
import { hasClozeSyntax } from '@/lib/cloze'
import { cn } from '@/lib/utils'
import type { DeckType, Flashcard } from '@/lib/types'

interface StudyCardProps {
  card: Flashcard
  deckType?: DeckType
  targetLang?: string | null
  sourceLang?: string | null
  reversed?: boolean
  isFlipped?: boolean
  onFlip?: () => void
}

export function StudyCard({
  card,
  deckType,
  targetLang,
  reversed = false,
  isFlipped: controlledFlipped,
  onFlip,
}: StudyCardProps) {
  const [internalFlipped, setInternalFlipped] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const isFlipped = controlledFlipped ?? internalFlipped
  const isLanguage = deckType === 'language'
  const isCloze = card.cardType === 'cloze' || hasClozeSyntax(card.front)
  const isReversed = reversed && !isCloze
  const frontContent = isReversed ? card.back : card.front
  const backContent = isReversed ? card.front : card.back

  useEffect(() => {
    setShowHint(false)
  }, [card.id])

  const handleFlip = () => {
    if (controlledFlipped === undefined) {
      setInternalFlipped((prev) => !prev)
    }
    onFlip?.()
  }

  return (
    <div className="perspective-1000 w-full max-w-xl mx-auto">
      <div
        className={cn(
          'relative h-[24rem] sm:h-[26rem] w-full cursor-pointer transition-transform duration-500 preserve-3d',
          isFlipped && 'rotate-y-180'
        )}
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (controlledFlipped !== undefined) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            handleFlip()
          }
        }}
      >
        {/* Front of card */}
        <div
          className={cn(
            'absolute inset-0 backface-hidden flex flex-col rounded-2xl bg-card p-6 sm:p-8 shadow-lg border border-border',
            'text-center'
          )}
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              {card.cardType && (
                <Badge variant="outline" className="text-[11px] capitalize">
                  {card.cardType}
                </Badge>
              )}
              {card.metadata?.partOfSpeech && (
                <Badge variant="secondary" className="text-[11px] italic">
                  {card.metadata.partOfSpeech}
                </Badge>
              )}
            </div>
            <RotateCcw className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center gap-3 py-3">
            <RichContent
              content={frontContent}
              clozeMode="mask"
              className="text-xl font-medium text-foreground w-full"
            />

            {!isReversed && card.metadata?.phonetic && (
              <p className="text-sm font-mono text-muted-foreground">
                {card.metadata.phonetic}
              </p>
            )}

            {isLanguage && !isReversed && (
              <SpeakButton
                text={card.front}
                lang={targetLang}
                showSlowToggle
              />
            )}

            {card.imageUrl && (
              <img
                src={card.imageUrl}
                alt="Flashcard visual"
                className="max-h-28 rounded-lg object-contain border border-border/60"
              />
            )}

            {card.hint && (
              <div onClick={(e) => e.stopPropagation()} className="pt-1">
                {showHint ? (
                  <p className="rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-300">
                    Hint: {card.hint}
                  </p>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-muted-foreground"
                    onClick={() => setShowHint(true)}
                  >
                    <Lightbulb className="mr-1 h-3.5 w-3.5" />
                    Show hint
                  </Button>
                )}
              </div>
            )}
          </div>

          <p className="shrink-0 pt-2 text-xs sm:text-sm text-muted-foreground">
            Click or press Space to reveal answer
          </p>
        </div>

        {/* Back of card */}
        <div
          className={cn(
            'absolute inset-0 backface-hidden rotate-y-180 flex flex-col rounded-2xl bg-primary/5 p-6 sm:p-8 shadow-lg border border-primary/20',
            'text-center'
          )}
        >
          <div className="flex items-center justify-between gap-2 shrink-0">
            <span className="text-xs uppercase tracking-wide font-semibold text-primary">
              Answer
            </span>
            <RotateCcw className="h-5 w-5 text-primary" />
          </div>

          <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center gap-3 py-3">
            {isCloze ? (
              <div className="space-y-3 w-full">
                <RichContent
                  content={card.front}
                  clozeMode="reveal"
                  className="text-lg text-foreground"
                />
                {card.back.trim() && (
                  <RichContent
                    content={card.back}
                    clozeMode="reveal"
                    className="text-sm text-muted-foreground border-t border-border/50 pt-2"
                  />
                )}
              </div>
            ) : (
              <>
                <RichContent
                  content={backContent}
                  clozeMode="reveal"
                  className="text-lg text-foreground w-full"
                />
                {isReversed && card.metadata?.phonetic && (
                  <p className="text-sm font-mono text-muted-foreground">
                    {card.metadata.phonetic}
                  </p>
                )}
                {isLanguage && isReversed && (
                  <SpeakButton
                    text={card.front}
                    lang={targetLang}
                    showSlowToggle
                  />
                )}
              </>
            )}

            {card.metadata?.examples && card.metadata.examples.length > 0 && (
              <div className="w-full space-y-2 rounded-xl border border-border/60 bg-background/70 p-3 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Examples
                </p>
                {card.metadata.examples.map((ex, idx) => (
                  <div key={idx} className="space-y-0.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-foreground">{ex.sentence}</p>
                      {isLanguage && (
                        <SpeakButton
                          text={ex.sentence}
                          lang={targetLang}
                          size="sm"
                        />
                      )}
                    </div>
                    {ex.translation && (
                      <p className="text-xs text-muted-foreground">
                        {ex.translation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            {card.explanation && (
              <div className="w-full rounded-xl border border-border/60 bg-background/70 p-3 text-left text-sm">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground mb-1">
                  Explanation
                </p>
                <RichContent content={card.explanation} clozeMode="reveal" />
              </div>
            )}
          </div>

          <p className="shrink-0 pt-2 text-xs sm:text-sm text-muted-foreground">
            Click or press Space to see question
          </p>
        </div>
      </div>
    </div>
  )
}
