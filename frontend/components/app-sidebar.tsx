"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Flame,
  LayoutDashboard,
  Library,
  GraduationCap,
  Settings,
  Plus,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/decks", icon: Library, label: "My Decks" },
  { href: "/study", icon: GraduationCap, label: "Study" },
  { href: "/settings", icon: Settings, label: "Settings" },
];

export function AppSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onToggle = () => setMobileOpen((open) => !open);
    window.addEventListener("app:toggle-sidebar", onToggle);
    return () => window.removeEventListener("app:toggle-sidebar", onToggle);
  }, []);

  const closeMobile = () => setMobileOpen(false);

  const sidebarContent = (
    <>
      <div className="mb-8">
        <Link
          href="/"
          className="flex items-center justify-center"
          onClick={closeMobile}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary">
            <Flame className="h-7 w-7 text-primary-foreground" />
          </div>
        </Link>
      </div>

      <nav className="flex flex-1 flex-col items-center gap-2">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group flex h-12 w-12 items-center justify-center rounded-xl transition-colors",
                isActive
                  ? "bg-sidebar-accent text-primary"
                  : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground",
              )}
              onClick={closeMobile}
            >
              <item.icon className="h-5 w-5" />
              <span className="sr-only">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto">
        <Button size="icon" className="h-12 w-12 rounded-xl" asChild>
          <Link href="/decks/new" onClick={closeMobile}>
            <Plus className="h-5 w-5" />
            <span className="sr-only">Create new deck</span>
          </Link>
        </Button>
      </div>
    </>
  );

  return (
    <>
      <aside className="fixed left-0 top-0 z-40 h-screen w-20 flex-col items-center bg-sidebar py-6 hidden md:flex">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            aria-label="Close menu"
            onClick={closeMobile}
            className="absolute inset-0 bg-black/40"
          />
          <div className="relative z-10 flex h-full w-64 flex-col bg-sidebar p-6">
            <button
              className="self-end mb-4 text-sidebar-foreground hover:text-primary"
              onClick={closeMobile}
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
