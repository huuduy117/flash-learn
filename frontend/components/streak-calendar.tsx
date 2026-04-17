'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { StreakDay } from '@/lib/types'

import React, { memo, useMemo } from 'react'

interface StreakCalendarProps {
  streakDays: StreakDay[]
}

export const StreakCalendar = memo(function StreakCalendar({ streakDays }: StreakCalendarProps) {
  const today = new Date()
  const currentMonth = today.getMonth()
  const currentYear = today.getFullYear()
  
  // Get the first day of the month
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1)
  const startingDayOfWeek = firstDayOfMonth.getDay()
  
  // Get number of days in the month
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate()
  
  // Create calendar grid
  const calendarDays: (number | null)[] = []
  
  // Add empty cells for days before the first of the month
  // Adjust for Monday start (0 = Monday, 6 = Sunday)
  const adjustedStartDay = startingDayOfWeek === 0 ? 6 : startingDayOfWeek - 1
  for (let i = 0; i < adjustedStartDay; i++) {
    calendarDays.push(null)
  }
  
  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day)
  }
  
  const studiedDatesSet = useMemo(() => {
    const set = new Set<string>()
    streakDays.forEach(sd => {
      if (sd.studied) {
        // Note: Using adjusted local string to avoid timezone offset shifts that toISOString() could cause
        const d = sd.date
        const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        set.add(ds)
      }
    })
    return set
  }, [streakDays])

  const isDayStudied = (day: number): boolean => {
    const ds = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return studiedDatesSet.has(ds)
  }
  
  const isToday = (day: number): boolean => {
    return day === today.getDate()
  }

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Streak</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-7 gap-1 text-center">
          {weekDays.map((day) => (
            <div
              key={day}
              className="p-1 text-xs font-medium text-muted-foreground"
            >
              {day}
            </div>
          ))}
          
          {calendarDays.map((day, index) => (
            <div
              key={index}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full text-sm mx-auto',
                day === null && 'invisible',
                day !== null && isDayStudied(day) && 'bg-primary text-primary-foreground',
                day !== null && isToday(day) && !isDayStudied(day) && 'border-2 border-primary',
                day !== null && !isDayStudied(day) && !isToday(day) && 'text-muted-foreground'
              )}
            >
              {day}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
})
