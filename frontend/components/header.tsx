"use client";

import { Search, Menu } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface HeaderProps {
  onMenuClick?: () => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
}

export function Header({
  onMenuClick,
  searchQuery,
  onSearchChange,
  searchPlaceholder = "Search",
}: HeaderProps) {
  const handleMenuClick = () => {
    if (onMenuClick) {
      onMenuClick();
      return;
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("app:toggle-sidebar"));
    }
  };

  return (
    <header className="flex h-14 items-center gap-3">
      <Button
        variant="ghost"
        size="icon"
        className="h-9 w-9 rounded-lg md:hidden"
        onClick={handleMenuClick}
      >
        <Menu className="h-4 w-4" strokeWidth={1.5} />
        <span className="sr-only">Toggle menu</span>
      </Button>

      <div className="relative w-full max-w-sm">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          strokeWidth={1.5}
        />
        <Input
          type="search"
          placeholder={searchPlaceholder}
          value={onSearchChange ? (searchQuery ?? "") : undefined}
          onChange={
            onSearchChange ? (e) => onSearchChange(e.target.value) : undefined
          }
          className="h-9 w-full rounded-lg border-border bg-card pl-9 pr-3 text-sm shadow-none"
        />
      </div>
    </header>
  );
}
