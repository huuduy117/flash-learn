'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { AppSidebar } from '@/components/app-sidebar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { deckService } from '@/services/deck.service'
import { useAuth } from '@/context/auth-context'
import { useToast } from '@/hooks/use-toast'

export default function NewDeckPage() {
  const router = useRouter()
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [topic, setTopic] = useState('')
  const [description, setDescription] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login')
    }
  }, [authLoading, isAuthenticated, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !topic.trim()) return
    
    setIsLoading(true)
    try {
      await deckService.createDeck({ name, topic, description })
      toast({
        title: 'Success',
        description: 'Deck created successfully',
      })
      router.push('/')
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.response?.data?.message || 'Failed to create deck',
        variant: 'destructive',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <AppSidebar />
      
      <main className="md:ml-20">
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
                Create a new flashcard deck to organize your learning material.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit}>
                <FieldGroup>
                  <Field>
                    <FieldLabel htmlFor="name">Deck Name</FieldLabel>
                    <Input
                      id="name"
                      placeholder="e.g., JavaScript Basics"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </Field>
                  
                  <Field>
                    <FieldLabel htmlFor="topic">Topic</FieldLabel>
                    <Input
                      id="topic"
                      placeholder="e.g., Programming"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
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
                    className="flex-1 rounded-xl"
                    onClick={() => router.push('/')}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 rounded-xl"
                    disabled={!name.trim() || !topic.trim() || isLoading}
                  >
                    {isLoading ? 'Creating...' : 'Create Deck'}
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
