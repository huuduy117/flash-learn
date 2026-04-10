'use client'

import Link from 'next/link'
import { Flame, BookOpen, Play } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import type { User } from '@/lib/types'

interface UserProfileCardProps {
  user: User
  quote: string
  onLogout?: () => void
}

export function UserProfileCard({ user, quote, onLogout }: UserProfileCardProps) {
  const initials = user.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <Card className="overflow-hidden">
      <CardContent className="flex flex-col items-center gap-4 p-6">
        {/* Avatar + Name */}
        <div className="flex items-center gap-3 w-full">
          <Avatar className="h-12 w-12">
            <AvatarImage src={user.avatar} alt={user.name} />
            <AvatarFallback className="bg-primary text-primary-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <span className="font-semibold text-foreground">{user.name}</span>
            <span className="text-xs text-muted-foreground">{user.role}</span>
          </div>
        </div>

        <Separator />

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-2 w-full text-center">
          <div className="flex flex-col items-center gap-1 rounded-lg bg-orange-500/10 p-2">
            <Flame className="h-4 w-4 text-orange-500" />
            <span className="text-lg font-bold text-foreground">{user.streak}</span>
            <span className="text-[10px] text-muted-foreground leading-tight">Day streak</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-lg bg-primary/10 p-2">
            <BookOpen className="h-4 w-4 text-primary" />
            <span className="text-lg font-bold text-foreground">{user.totalCards}</span>
            <span className="text-[10px] text-muted-foreground leading-tight">Total cards</span>
          </div>
          <div className="flex flex-col items-center gap-1 rounded-lg bg-green-500/10 p-2">
            <Play className="h-4 w-4 text-green-500" />
            <span className="text-lg font-bold text-foreground">{user.studiedToday}</span>
            <span className="text-[10px] text-muted-foreground leading-tight">Today</span>
          </div>
        </div>

        <Separator />

        {/* Daily Quote */}
        <div className="w-full">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Quote of the day
          </h4>
          <p className="text-sm italic text-foreground/80">&ldquo;{quote}&rdquo;</p>
        </div>

        <Button
          variant="outline"
          className="w-full rounded-xl"
          onClick={onLogout}
          asChild
        >
          <Link href="/login">Log out</Link>
        </Button>
      </CardContent>
    </Card>
  )
}
