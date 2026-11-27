'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Brain, Languages } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useCreateDeck } from '@/hooks/use-decks'
import { useAuth } from '@/context/auth-context'
import { useToast } from '@/hooks/use-toast'
import {
  KNOWLEDGE_LEVELS,
  LANGUAGE_LEVELS,
  LANGUAGE_OPTIONS,
} from '@/lib/languages'
import type { DeckType } from '@/lib/types'
import { cn } from '@/lib/utils'

export default function NewDeckPage() {
  const router = useRouter()
  const { isAuthenticated, isInitializing } = useAuth()
  const { toast } = useToast()
  const createDeckMutation = useCreateDeck()
  const [deckType, setDeckType] = useState<DeckType>('language')
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [description, setDescription] = useState('')
  const [targetLang, setTargetLang] = useState('en')
  const [sourceLang, setSourceLang] = useState('vi')
  const [level, setLevel] = useState('B1')
  const [tagsInput, setTagsInput] = useState('')
  const isLoading = createDeckMutation.isPending

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, isInitializing, router])

  const handleTrackChange = (nextType: DeckType) => {
    setDeckType(nextType)
    setLevel(nextType === 'language' ? 'B1' : 'Beginner')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !topic.trim()) return

    const tags = Array.from(
      new Set(
        tagsInput
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 10)

    try {
      await createDeckMutation.mutateAsync({
        name: name.trim(),
        topic: topic.trim(),
        description: description.trim() || undefined,
        deckType,
        targetLang: deckType === 'language' ? targetLang : null,
        sourceLang: deckType === 'language' ? sourceLang : null,
        level: level || null,
        tags,
      })
      toast({
        title: 'Success',
        description: 'Deck created successfully',
      })
      router.push('/')
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || error.message || 'Failed to create deck',
        variant: 'destructive',
      })
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      
      <main className="md:ml-60">
        <div className="p-4 md:p-6 lg:p-8 max-w-2xl mx-auto">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <Button variant="ghost" size="icon" asChild>
              <Link href="/">
                <ArrowLeft className="h-5 w-5" />
                <span className="sr-only">Back to dashboard</span>
              </Link>
            </Button>
            <h1 className="text-2xl font-bold text-foreground">Create New Deck</h1>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Deck Details</CardTitle>
              <CardDescription>
                Choose your learning track and organize your study deck.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit}>
                <FieldGroup>
                  {/* Learning Track Selector */}
                  <Field>
                    <FieldLabel>Learning Track</FieldLabel>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => handleTrackChange('language')}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors duration-150 cursor-pointer',
                          deckType === 'language'
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border hover:bg-muted/50'
                        )}
                      >
                        <div
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border',
                            deckType === 'language'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          <Languages className="h-4 w-4" strokeWidth={1.5} />
                        </div>
                        <div>
                          <p className="font-medium text-sm text-foreground">
                            Language Learning
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Vocabulary, IPA, audio TTS &amp; example sentences
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleTrackChange('knowledge')}
                        className={cn(
                          'flex items-start gap-3 rounded-lg border p-4 text-left transition-colors duration-150 cursor-pointer',
                          deckType === 'knowledge'
                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                            : 'border-border hover:bg-muted/50'
                        )}
                      >
                        <div
                          className={cn(
                            'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border',
                            deckType === 'knowledge'
                              ? 'bg-primary/10 text-primary'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          <Brain className="h-4 w-4" strokeWidth={1.5} />
                        </div>
                        <div>
                          <p className="font-medium text-sm text-foreground">
                            New Knowledge
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Concepts, Markdown, code snippets, math &amp; cloze
                          </p>
                        </div>
                      </button>
                    </div>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="name">Deck Name</FieldLabel>
                    <Input
                      id="name"
                      placeholder={
                        deckType === 'language'
                          ? 'e.g., IELTS Core Vocabulary'
                          : 'e.g., React & System Design'
                      }
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                  
                  <Field>
                    <FieldLabel htmlFor="topic">Topic</FieldLabel>
                    <Input
                      id="topic"
                      placeholder={
                        deckType === 'language'
                          ? 'e.g., Business English'
                          : 'e.g., Frontend Engineering'
                      }
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                    />
                  </Field>

                  {deckType === 'language' ? (
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field>
                        <FieldLabel htmlFor="target-lang">Target Language</FieldLabel>
                        <Select value={targetLang} onValueChange={setTargetLang}>
                          <SelectTrigger id="target-lang">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGE_OPTIONS.map((lang) => (
                              <SelectItem key={lang.code} value={lang.code}>
                                {lang.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="source-lang">Your Language</FieldLabel>
                        <Select value={sourceLang} onValueChange={setSourceLang}>
                          <SelectTrigger id="source-lang">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGE_OPTIONS.map((lang) => (
                              <SelectItem key={lang.code} value={lang.code}>
                                {lang.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>

                      <Field>
                        <FieldLabel htmlFor="level">CEFR Level</FieldLabel>
                        <Select value={level} onValueChange={setLevel}>
                          <SelectTrigger id="level">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {LANGUAGE_LEVELS.map((lvl) => (
                              <SelectItem key={lvl} value={lvl}>
                                {lvl}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </Field>
                    </div>
                  ) : (
                    <Field>
                      <FieldLabel htmlFor="knowledge-level">Difficulty Level</FieldLabel>
                      <Select value={level} onValueChange={setLevel}>
                        <SelectTrigger id="knowledge-level">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {KNOWLEDGE_LEVELS.map((lvl) => (
                            <SelectItem key={lvl} value={lvl}>
                              {lvl}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  )}

                  <Field>
                    <FieldLabel htmlFor="tags">Tags (Comma-separated, Optional)</FieldLabel>
                    <Input
                      id="tags"
                      placeholder={
                        deckType === 'language'
                          ? 'e.g., ielts, speaking, daily'
                          : 'e.g., algorithms, sql, interview'
                      }
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                    />
                  </Field>
                  
                  <Field>
                    <FieldLabel htmlFor="description">Description (Optional)</FieldLabel>
                    <Textarea
                      id="description"
                      placeholder="What will you learn with this deck?"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="resize-none"
                      rows={3}
                    />
                  </Field>
                </FieldGroup>
                
                <div className="flex gap-3 mt-6">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1 h-10 rounded-lg"
                    onClick={() => router.push('/')}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 h-10 rounded-lg"
                    disabled={!name.trim() || !topic.trim() || isLoading}
                  >
                    {isLoading ? 'Creating…' : 'Create Deck'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  )
}
