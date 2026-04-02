'use client'

import { RefreshCcw, Check, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface StudyControlsProps {
  onAgain: () => void
  onGood: () => void
  onEasy: () => void
  disabled?: boolean
}

export function StudyControls({ onAgain, onGood, onEasy, disabled }: StudyControlsProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full max-w-xl mx-auto">
      <Button
        variant="outline"
        size="lg"
        className="w-full sm:w-auto rounded-xl border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:border-red-300 dark:border-red-900 dark:bg-red-950 dark:text-red-400 dark:hover:bg-red-900"
        onClick={onAgain}
        disabled={disabled}
      >
        <RefreshCcw className="mr-2 h-4 w-4" />
        Again
      </Button>
      
      <Button
        variant="outline"
        size="lg"
        className="w-full sm:w-auto rounded-xl border-yellow-200 bg-yellow-50 text-yellow-600 hover:bg-yellow-100 hover:border-yellow-300 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-400 dark:hover:bg-yellow-900"
        onClick={onGood}
        disabled={disabled}
      >
        <Check className="mr-2 h-4 w-4" />
        Good
      </Button>
      
      <Button
        variant="outline"
        size="lg"
        className="w-full sm:w-auto rounded-xl border-green-200 bg-green-50 text-green-600 hover:bg-green-100 hover:border-green-300 dark:border-green-900 dark:bg-green-950 dark:text-green-400 dark:hover:bg-green-900"
        onClick={onEasy}
        disabled={disabled}
      >
        <Zap className="mr-2 h-4 w-4" />
        Easy
      </Button>
    </div>
  )
}
