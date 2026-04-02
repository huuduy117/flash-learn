'use client'

import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Flashcard } from '@/lib/types'

interface StudyCardProps {
  card: Flashcard
  onFlip?: () => void
}

export function StudyCard({ card, onFlip }: StudyCardProps) {
  const [isFlipped, setIsFlipped] = useState(false)

  const handleFlip = () => {
    setIsFlipped(!isFlipped)
    onFlip?.()
  }

  return (
    <div className="perspective-1000 w-full max-w-xl mx-auto">
      <div
        className={cn(
          'relative h-80 w-full cursor-pointer transition-transform duration-500 preserve-3d',
          isFlipped && 'rotate-y-180'
        )}
        onClick={handleFlip}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            handleFlip()
          }
        }}
      >
        {/* Front of card */}
        <div
          className={cn(
            'absolute inset-0 backface-hidden flex flex-col items-center justify-center rounded-2xl bg-card p-8 shadow-lg border border-border',
            'text-center'
          )}
        >
          <div className="absolute top-4 right-4 text-muted-foreground">
            <RotateCcw className="h-5 w-5" />
          </div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground mb-4">
            Question
          </p>
          <p className="text-xl font-medium text-foreground">{card.front}</p>
          <p className="absolute bottom-4 text-sm text-muted-foreground">
            Click to reveal answer
          </p>
        </div>

        {/* Back of card */}
        <div
          className={cn(
            'absolute inset-0 backface-hidden rotate-y-180 flex flex-col items-center justify-center rounded-2xl bg-primary/5 p-8 shadow-lg border border-primary/20',
            'text-center'
          )}
        >
          <div className="absolute top-4 right-4 text-primary">
            <RotateCcw className="h-5 w-5" />
          </div>
          <p className="text-xs uppercase tracking-wide text-primary mb-4">
            Answer
          </p>
          <p className="text-lg text-foreground">{card.back}</p>
          <p className="absolute bottom-4 text-sm text-muted-foreground">
            Click to see question
          </p>
        </div>
      </div>
    </div>
  )
}
