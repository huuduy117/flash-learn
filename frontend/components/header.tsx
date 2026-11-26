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
  searchPlaceholder = "Search decks...",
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
    <header className="flex items-center gap-4 px-4 py-4 md:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="md:hidden"
        onClick={handleMenuClick}
      >
        <Menu className="h-5 w-5" />
        <span className="sr-only">Toggle menu</span>
      </Button>

      <div className="relative max-w-md flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder={searchPlaceholder}
          value={onSearchChange ? (searchQuery ?? "") : undefined}
          onChange={onSearchChange ? (e) => onSearchChange(e.target.value) : undefined}
          className="h-10 w-full rounded-xl bg-card pl-10 pr-4 shadow-sm"
        />
      </div>
    </header>
  );
}
