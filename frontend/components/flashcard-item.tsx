'use client'

import React, { memo } from 'react'
import { ImageIcon, Lightbulb, Pencil, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { SpeakButton } from '@/components/speak-button'
import { RichContent } from '@/components/rich-content'
import type { DeckType, Flashcard } from '@/lib/types'

interface FlashcardItemProps {
  card: Flashcard
  deckType?: DeckType
  targetLang?: string | null
  onEdit?: (card: Flashcard) => void
  onDelete?: (card: Flashcard) => void
}

const difficultyColors = {
  easy: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  hard: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

export const FlashcardItem = memo(function FlashcardItem({
  card,
  deckType,
  targetLang,
  onEdit,
  onDelete,
}: FlashcardItemProps) {
  const isLanguage = deckType === 'language'

  return (
    <Card className="group p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className={difficultyColors[card.difficulty]}
            >
              {card.difficulty}
            </Badge>
            {card.cardType && card.cardType !== 'basic' && (
              <Badge variant="outline" className="text-[11px] capitalize">
                {card.cardType}
              </Badge>
            )}
            {card.metadata?.partOfSpeech && (
              <span className="text-xs italic text-muted-foreground">
                {card.metadata.partOfSpeech}
              </span>
            )}
            <span className="text-xs text-muted-foreground">
              Reviewed {card.repetitions} times
            </span>
            {card.hint && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                <Lightbulb className="h-3 w-3" />
                Hint
              </span>
            )}
            {card.imageUrl && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <ImageIcon className="h-3 w-3" />
                Image
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <RichContent
                content={card.front}
                clozeMode="raw"
                className="font-medium text-foreground"
              />
              {card.metadata?.phonetic && (
                <span className="text-xs font-mono text-muted-foreground">
                  {card.metadata.phonetic}
                </span>
              )}
              {isLanguage && (
                <SpeakButton text={card.front} lang={targetLang} size="sm" />
              )}
            </div>
            <RichContent
              content={card.back}
              clozeMode="raw"
              className="text-sm text-muted-foreground line-clamp-2"
            />
            {card.metadata?.examples?.[0]?.sentence && (
              <p className="text-xs italic text-muted-foreground/90">
                &ldquo;{card.metadata.examples[0].sentence}&rdquo;
              </p>
            )}
          </div>
        </div>
        
        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onEdit?.(card)}
          >
            <Pencil className="h-4 w-4" />
            <span className="sr-only">Edit card</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => onDelete?.(card)}
          >
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">Delete card</span>
          </Button>
        </div>
      </div>
    </Card>
  )
})
