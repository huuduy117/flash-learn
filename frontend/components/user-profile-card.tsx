'use client'

import Link from 'next/link'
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

        <div className="w-full">
          <h4 className="mb-2 font-semibold text-foreground">
            &quot;Quote of the day&quot;
          </h4>
          <p className="text-sm italic text-muted-foreground">{quote}</p>
        </div>

        <Button
          variant="default"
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
