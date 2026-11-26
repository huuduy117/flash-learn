'use client'

import { RefreshCcw, Clock, Check, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ReviewRating } from '@/lib/types'

interface StudyControlsProps {
  onAgain: () => void
  onHard: () => void
  onGood: () => void
  onEasy: () => void
  intervals?: Record<ReviewRating, string>
  disabled?: boolean
}

export function StudyControls({
  onAgain,
  onHard,
  onGood,
  onEasy,
  intervals,
  disabled,
}: StudyControlsProps) {
  const buttons = [
    {
      key: '1',
      label: 'Again',
      interval: intervals?.again ?? '10m',
      icon: RefreshCcw,
      onClick: onAgain,
      className:
        'border-red-200 bg-red-50 text-red-600 hover:bg-red-100 hover:border-red-300 dark:border-red-900 dark:bg-red-950 dark:text-red-400 dark:hover:bg-red-900',
    },
    {
      key: '2',
      label: 'Hard',
      interval: intervals?.hard ?? '1d',
      icon: Clock,
      onClick: onHard,
      className:
        'border-orange-200 bg-orange-50 text-orange-600 hover:bg-orange-100 hover:border-orange-300 dark:border-orange-900 dark:bg-orange-950 dark:text-orange-400 dark:hover:bg-orange-900',
    },
    {
      key: '3',
      label: 'Good',
      interval: intervals?.good ?? '1d',
      icon: Check,
      onClick: onGood,
      className:
        'border-yellow-200 bg-yellow-50 text-yellow-700 hover:bg-yellow-100 hover:border-yellow-300 dark:border-yellow-900 dark:bg-yellow-950 dark:text-yellow-400 dark:hover:bg-yellow-900',
    },
    {
      key: '4',
      label: 'Easy',
      interval: intervals?.easy ?? '4d',
      icon: Zap,
      onClick: onEasy,
      className:
        'border-green-200 bg-green-50 text-green-600 hover:bg-green-100 hover:border-green-300 dark:border-green-900 dark:bg-green-950 dark:text-green-400 dark:hover:bg-green-900',
    },
  ]

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-xl mx-auto">
      {buttons.map((btn) => {
        const Icon = btn.icon
        return (
          <Button
            key={btn.key}
            variant="outline"
            size="lg"
            className={`h-auto py-3 px-4 rounded-xl flex flex-col items-center gap-1 ${btn.className}`}
            onClick={btn.onClick}
            disabled={disabled}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              <Icon className="h-4 w-4" />
              <span>{btn.label}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs opacity-80">
              <span>{btn.interval}</span>
              <kbd className="hidden sm:inline-block rounded bg-background/60 px-1.5 py-0.5 text-[10px] font-mono border border-current/20">
                {btn.key}
              </kbd>
            </div>
          </Button>
        )
      })}
    </div>
  )
}
