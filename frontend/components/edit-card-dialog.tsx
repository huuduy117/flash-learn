'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Pencil, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { PART_OF_SPEECH_OPTIONS } from '@/lib/languages'
import { cardService } from '@/services/card.service'
import { useToast } from '@/hooks/use-toast'
import type { CardMetadata, CardType, DeckType, Flashcard } from '@/lib/types'
import type { CardFormPayload } from '@/components/add-card-dialog'

interface EditCardDialogProps {
  card: Flashcard | null          // null = dialog closed
  deckType?: DeckType
  onClose: () => void
  onSave: (card: Flashcard, updates: CardFormPayload) => Promise<void>
}

export function EditCardDialog({
  card,
  deckType = 'knowledge',
  onClose,
  onSave,
}: EditCardDialogProps) {
  const { toast } = useToast()
  const [cardType, setCardType] = useState<CardType>('basic')
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [phonetic, setPhonetic] = useState('')
  const [partOfSpeech, setPartOfSpeech] = useState('')
  const [exampleSentence, setExampleSentence] = useState('')
  const [exampleTranslation, setExampleTranslation] = useState('')
  const [hint, setHint] = useState('')
  const [explanation, setExplanation] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [saving, setSaving] = useState(false)

  const frontRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Sync form fields whenever a new card is passed in
  useEffect(() => {
    if (card) {
      setCardType(card.cardType || (deckType === 'language' ? 'vocabulary' : 'basic'))
      setFront(card.front)
      setBack(card.back)
      setDifficulty(card.difficulty)
      setPhonetic(card.metadata?.phonetic || '')
      setPartOfSpeech(card.metadata?.partOfSpeech || '')
      setExampleSentence(card.metadata?.examples?.[0]?.sentence || '')
      setExampleTranslation(card.metadata?.examples?.[0]?.translation || '')
      setHint(card.hint || '')
      setExplanation(card.explanation || '')
      setImageUrl(card.imageUrl || '')
    }
  }, [card, deckType])

  const handleWrapCloze = () => {
    const el = frontRef.current
    if (!el) return
    const start = el.selectionStart ?? 0
    const end = el.selectionEnd ?? 0
    if (start === end) {
      setFront((prev) => `${prev}${prev ? ' ' : ''}{{c1::answer}}`)
      return
    }
    const selected = front.slice(start, end)
    setFront(`${front.slice(0, start)}{{c1::${selected}}}${front.slice(end)}`)
  }

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''

    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'Error', description: 'Image must be smaller than 5 MB', variant: 'destructive' })
      return
    }

    setIsUploadingImage(true)
    try {
      const url = await cardService.uploadImage(file)
      setImageUrl(url)
      toast({ title: 'Image uploaded', description: 'Attached image to card' })
    } catch (err: any) {
      toast({
        title: 'Upload failed',
        description: err.message || 'Could not upload image',
        variant: 'destructive',
      })
    } finally {
      setIsUploadingImage(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!card || !front.trim() || !back.trim()) return

    const metadata: CardMetadata = { ...(card.metadata ?? {}) }
    if (phonetic.trim()) metadata.phonetic = phonetic.trim()
    else delete metadata.phonetic

    if (partOfSpeech.trim()) metadata.partOfSpeech = partOfSpeech.trim()
    else delete metadata.partOfSpeech

    if (exampleSentence.trim()) {
      const rest = (metadata.examples ?? []).slice(1)
      const first = exampleTranslation.trim()
        ? { sentence: exampleSentence.trim(), translation: exampleTranslation.trim() }
        : { sentence: exampleSentence.trim() }
      metadata.examples = [first, ...rest]
    } else {
      delete metadata.examples
    }

    setSaving(true)
    try {
      await onSave(card, {
        front: front.trim(),
        back: back.trim(),
        difficulty,
        cardType,
        hint: hint.trim() || null,
        explanation: explanation.trim() || null,
        imageUrl: imageUrl.trim() || null,
        metadata,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!card} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4" />
              Edit Flashcard
            </DialogTitle>
            <DialogDescription>
              Update the content and metadata of this flashcard.
            </DialogDescription>
          </DialogHeader>

          <FieldGroup className="py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="edit-card-type">Card Type</FieldLabel>
                <Select
                  value={cardType}
                  onValueChange={(v: CardType) => setCardType(v)}
                  disabled={saving}
                >
                  <SelectTrigger id="edit-card-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="vocabulary">Vocabulary</SelectItem>
                    <SelectItem value="concept">Concept / Markdown</SelectItem>
                    <SelectItem value="cloze">Cloze Deletion</SelectItem>
                    <SelectItem value="basic">Basic</SelectItem>
                  </SelectContent>
                </Select>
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
            </div>

            <Field>
              <div className="flex items-center justify-between gap-2">
                <FieldLabel htmlFor="edit-front">Front (Question)</FieldLabel>
                {cardType === 'cloze' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs rounded-lg"
                    onClick={handleWrapCloze}
                    disabled={saving}
                  >
                    Wrap as Cloze
                  </Button>
                )}
              </div>
              <Textarea
                ref={frontRef}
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

            {cardType === 'vocabulary' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="edit-phonetic">Phonetic / IPA</FieldLabel>
                    <Input
                      id="edit-phonetic"
                      placeholder="/ɪˈfɛm.ər.əl/"
                      value={phonetic}
                      onChange={(e) => setPhonetic(e.target.value)}
                      disabled={saving}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="edit-pos">Part of Speech</FieldLabel>
                    <Select
                      value={partOfSpeech || '__none__'}
                      onValueChange={(v) => setPartOfSpeech(v === '__none__' ? '' : v)}
                      disabled={saving}
                    >
                      <SelectTrigger id="edit-pos">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">None</SelectItem>
                        {PART_OF_SPEECH_OPTIONS.map((pos) => (
                          <SelectItem key={pos} value={pos}>
                            {pos}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor="edit-example-sentence">Example Sentence</FieldLabel>
                  <Input
                    id="edit-example-sentence"
                    value={exampleSentence}
                    onChange={(e) => setExampleSentence(e.target.value)}
                    disabled={saving}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="edit-example-translation">Example Translation</FieldLabel>
                  <Input
                    id="edit-example-translation"
                    value={exampleTranslation}
                    onChange={(e) => setExampleTranslation(e.target.value)}
                    disabled={saving}
                  />
                </Field>
              </>
            )}

            <Field>
              <FieldLabel htmlFor="edit-hint">Hint</FieldLabel>
              <Input
                id="edit-hint"
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                disabled={saving}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-explanation">Notes / Explanation</FieldLabel>
              <Textarea
                id="edit-explanation"
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="resize-none"
                rows={2}
                disabled={saving}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="edit-image-url">Image URL or Upload</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="edit-image-url"
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  disabled={saving}
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleUploadImage}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={saving || isUploadingImage}
                  className="shrink-0"
                >
                  {isUploadingImage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                </Button>
              </div>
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
              disabled={!front.trim() || !back.trim() || saving || isUploadingImage}
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
