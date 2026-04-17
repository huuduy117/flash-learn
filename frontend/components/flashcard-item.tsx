'use client'

import React, { memo } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import type { Flashcard } from '@/lib/types'

interface FlashcardItemProps {
  card: Flashcard
  onEdit?: (card: Flashcard) => void
  onDelete?: (card: Flashcard) => void
}

const difficultyColors = {
  easy: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  hard: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
}

export const FlashcardItem = memo(function FlashcardItem({ card, onEdit, onDelete }: FlashcardItemProps) {

  return (
    <Card className="group p-4 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 space-y-2">
          <div className="flex items-center gap-2">
            <Badge 
              variant="secondary" 
              className={difficultyColors[card.difficulty]}
            >
              {card.difficulty}
            </Badge>
            <span className="text-xs text-muted-foreground">
              Reviewed {card.repetitions} times
            </span>
          </div>
          <div className="space-y-1">
            <p className="font-medium text-foreground">{card.front}</p>
            <p className="text-sm text-muted-foreground line-clamp-2">
              {card.back}
            </p>
          </div>
        </div>
        
        <div className="flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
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
