'use client'

import { useState, useEffect } from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import type { Flashcard } from '@/lib/types'

interface EditCardDialogProps {
  card: Flashcard | null          // null = dialog closed
  onClose: () => void
  onSave: (card: Flashcard, updates: { front: string; back: string; difficulty: 'easy' | 'medium' | 'hard' }) => Promise<void>
}

export function EditCardDialog({ card, onClose, onSave }: EditCardDialogProps) {
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [saving, setSaving] = useState(false)

  // Sync form fields whenever a new card is passed in
  useEffect(() => {
    if (card) {
      setFront(card.front)
      setBack(card.back)
      setDifficulty(card.difficulty)
    }
  }, [card])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!card || !front.trim() || !back.trim()) return

    console.log('[EditCard] Saving card id:', card.id, { front, back, difficulty })
    setSaving(true)
    try {
      await onSave(card, { front: front.trim(), back: back.trim(), difficulty })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!card} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-[480px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4" />
              Edit Flashcard
            </DialogTitle>
            <DialogDescription>
              Update the content of this flashcard.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-4">
            <Field>
              <FieldLabel htmlFor="edit-front">Front (Question)</FieldLabel>
              <Textarea
                id="edit-front"
                placeholder="Enter the question or term..."
                value={front}
                onChange={(e) => setFront(e.target.value)}
                className="resize-none min-h-[80px]"
                disabled={saving}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-back">Back (Answer)</FieldLabel>
              <Textarea
                id="edit-back"
                placeholder="Enter the answer or definition..."
                value={back}
                onChange={(e) => setBack(e.target.value)}
                className="resize-none min-h-[80px]"
                disabled={saving}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-difficulty">Difficulty</FieldLabel>
              <Select
                value={difficulty}
                onValueChange={(v: 'easy' | 'medium' | 'hard') => setDifficulty(v)}
                disabled={saving}
              >
                <SelectTrigger id="edit-difficulty">
                  <SelectValue placeholder="Select difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!front.trim() || !back.trim() || saving}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
