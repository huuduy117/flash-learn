'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Plus, Upload } from 'lucide-react'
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
  DialogTrigger,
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
import type { CardMetadata, CardType, DeckType } from '@/lib/types'

export interface CardFormPayload {
  front: string
  back: string
  difficulty: 'easy' | 'medium' | 'hard'
  cardType: CardType
  hint: string | null
  explanation: string | null
  imageUrl: string | null
  metadata: CardMetadata
}

interface AddCardDialogProps {
  deckType?: DeckType
  onAdd: (card: CardFormPayload) => void
}

export function AddCardDialog({ deckType = 'knowledge', onAdd }: AddCardDialogProps) {
  const { toast } = useToast()
  const defaultCardType: CardType = deckType === 'language' ? 'vocabulary' : 'concept'
  const [open, setOpen] = useState(false)
  const [cardType, setCardType] = useState<CardType>(defaultCardType)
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

  const frontRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setCardType(deckType === 'language' ? 'vocabulary' : 'concept')
  }, [deckType])

  const resetForm = () => {
    setCardType(defaultCardType)
    setFront('')
    setBack('')
    setDifficulty('medium')
    setPhonetic('')
    setPartOfSpeech('')
    setExampleSentence('')
    setExampleTranslation('')
    setHint('')
    setExplanation('')
    setImageUrl('')
  }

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
    const next = `${front.slice(0, start)}{{c1::${selected}}}${front.slice(end)}`
    setFront(next)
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim()) return

    const metadata: CardMetadata = {}
    if (phonetic.trim()) metadata.phonetic = phonetic.trim()
    if (partOfSpeech.trim()) metadata.partOfSpeech = partOfSpeech.trim()
    if (exampleSentence.trim()) {
      metadata.examples = [
        exampleTranslation.trim()
          ? { sentence: exampleSentence.trim(), translation: exampleTranslation.trim() }
          : { sentence: exampleSentence.trim() },
      ]
    }

    onAdd({
      front: front.trim(),
      back: back.trim(),
      difficulty,
      cardType,
      hint: hint.trim() || null,
      explanation: explanation.trim() || null,
      imageUrl: imageUrl.trim() || null,
      metadata,
    })
    resetForm()
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-xl">
          <Plus className="mr-2 h-4 w-4" />
          Add Card
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[540px] max-h-[85vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Add New Flashcard</DialogTitle>
            <DialogDescription>
              {deckType === 'language'
                ? 'Add vocabulary with pronunciation, examples, and memory cues.'
                : 'Add a concept, Markdown/code note, or cloze deletion card.'}
            </DialogDescription>
          </DialogHeader>
          
          <FieldGroup className="py-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="card-type">Card Type</FieldLabel>
                <Select value={cardType} onValueChange={(v: CardType) => setCardType(v)}>
                  <SelectTrigger id="card-type">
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
                <FieldLabel htmlFor="difficulty">Difficulty</FieldLabel>
                <Select value={difficulty} onValueChange={(v: 'easy' | 'medium' | 'hard') => setDifficulty(v)}>
                  <SelectTrigger id="difficulty">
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
                <FieldLabel htmlFor="front">
                  {cardType === 'vocabulary'
                    ? 'Front (Word / Phrase)'
                    : cardType === 'cloze'
                      ? 'Front (Use {{c1::answer}} syntax)'
                      : 'Front (Question / Prompt)'}
                </FieldLabel>
                {cardType === 'cloze' && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs rounded-lg"
                    onClick={handleWrapCloze}
                  >
                    Wrap as Cloze
                  </Button>
                )}
              </div>
              <Textarea
                ref={frontRef}
                id="front"
                placeholder={
                  cardType === 'vocabulary'
                    ? 'e.g., Ephemeral'
                    : cardType === 'cloze'
                      ? 'e.g., HTTP status {{c1::429}} means Too Many Requests'
                      : 'Supports **bold**, `code`, ```code blocks```, and $math$...'
                }
                value={front}
                onChange={(e) => setFront(e.target.value)}
                className="resize-none min-h-[80px]"
              />
            </Field>
            
            <Field>
              <FieldLabel htmlFor="back">
                {cardType === 'vocabulary' ? 'Back (Meaning / Translation)' : 'Back (Answer)'}
              </FieldLabel>
              <Textarea
                id="back"
                placeholder="Enter the answer or definition..."
                value={back}
                onChange={(e) => setBack(e.target.value)}
                className="resize-none min-h-[80px]"
              />
            </Field>

            {cardType === 'vocabulary' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor="phonetic">Phonetic / IPA (Optional)</FieldLabel>
                    <Input
                      id="phonetic"
                      placeholder="e.g., /ɪˈfɛm.ər.əl/"
                      value={phonetic}
                      onChange={(e) => setPhonetic(e.target.value)}
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="pos">Part of Speech (Optional)</FieldLabel>
                    <Select
                      value={partOfSpeech || '__none__'}
                      onValueChange={(v) => setPartOfSpeech(v === '__none__' ? '' : v)}
                    >
                      <SelectTrigger id="pos">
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
                  <FieldLabel htmlFor="example-sentence">Example Sentence (Optional)</FieldLabel>
                  <Input
                    id="example-sentence"
                    placeholder="Sentence using this word in context..."
                    value={exampleSentence}
                    onChange={(e) => setExampleSentence(e.target.value)}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="example-translation">Example Translation (Optional)</FieldLabel>
                  <Input
                    id="example-translation"
                    placeholder="Meaning of the example sentence..."
                    value={exampleTranslation}
                    onChange={(e) => setExampleTranslation(e.target.value)}
                  />
                </Field>
              </>
            )}

            <Field>
              <FieldLabel htmlFor="hint">Hint (Optional)</FieldLabel>
              <Input
                id="hint"
                placeholder="Short memory cue before flipping..."
                value={hint}
                onChange={(e) => setHint(e.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="explanation">Notes / Explanation (Optional)</FieldLabel>
              <Textarea
                id="explanation"
                placeholder="Usage notes, deeper explanation, or code example..."
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                className="resize-none"
                rows={2}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="image-url">Image URL or Upload (Optional)</FieldLabel>
              <div className="flex gap-2">
                <Input
                  id="image-url"
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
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
                  disabled={isUploadingImage}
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
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!front.trim() || !back.trim() || isUploadingImage}>
              Add Card
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
