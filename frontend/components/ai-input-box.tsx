'use client'

import { useState } from 'react'
import { Sparkles, Loader2, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Label } from '@/components/ui/label'

interface AIInputBoxProps {
  onGenerate: (prompt: string, count: number) => Promise<void>
}

const MIN_COUNT = 1
const MAX_COUNT = 15

export function AIInputBox({ onGenerate }: AIInputBoxProps) {
  const [prompt, setPrompt] = useState('')
  const [count, setCount] = useState(5)
  const [isLoading, setIsLoading] = useState(false)

  const increment = () => setCount((c) => Math.min(c + 1, MAX_COUNT))
  const decrement = () => setCount((c) => Math.max(c - 1, MIN_COUNT))

  const handleGenerate = async () => {
    if (!prompt.trim()) return

    setIsLoading(true)
    try {
      await onGenerate(prompt.trim(), count)
      setPrompt('')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Sparkles className="h-5 w-5 text-primary" />
          Generate with AI
        </CardTitle>
        <CardDescription>
          Describe what you want to learn and AI will create flashcards for you
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Topic textarea */}
          <Textarea
            placeholder="e.g., React hooks and their use cases..."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="min-h-[80px] resize-none"
            disabled={isLoading}
          />

          {/* Card count stepper */}
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium text-foreground">
              Number of cards
            </Label>
            <div className="flex items-center gap-3">
              <Button
                id="ai-count-decrement"
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg"
                onClick={decrement}
                disabled={count <= MIN_COUNT || isLoading}
                aria-label="Decrease card count"
              >
                <Minus className="h-3 w-3" />
              </Button>
              <span
                id="ai-card-count-display"
                className="w-8 text-center text-lg font-semibold tabular-nums"
                aria-live="polite"
              >
                {count}
              </span>
              <Button
                id="ai-count-increment"
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8 rounded-lg"
                onClick={increment}
                disabled={count >= MAX_COUNT || isLoading}
                aria-label="Increase card count"
              >
                <Plus className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Generate button */}
          <Button
            id="ai-generate-btn"
            onClick={handleGenerate}
            disabled={!prompt.trim() || isLoading}
            className="w-full rounded-xl"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating {count} cards...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate {count} Flashcard{count !== 1 ? 's' : ''}
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
