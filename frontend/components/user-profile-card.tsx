"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { User } from "@/lib/types";

interface UserProfileCardProps {
  user: User;
  quote: string;
  onLogout?: () => void;
}

export function UserProfileCard({
  user,
  quote,
  onLogout,
}: UserProfileCardProps) {
  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-4">
      <div className="flex items-center gap-3">
        <Avatar className="h-10 w-10">
          <AvatarImage src={user.avatar} alt={user.name} />
          <AvatarFallback className="bg-muted text-sm font-medium text-foreground">
            {initials || "U"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-foreground">
            {user.name}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {user.role || user.email}
          </p>
        </div>
      </div>

      <Separator />

      <div className="space-y-1.5">
        <p className="text-xs font-medium text-muted-foreground">Daily note</p>
        <p className="text-sm leading-relaxed text-foreground/85">
          &ldquo;{quote}&rdquo;
        </p>
      </div>

      <Button
        variant="outline"
        className="h-9 w-full rounded-lg text-sm font-medium"
        onClick={onLogout}
      >
        Sign out
      </Button>
    </div>
  );
}
