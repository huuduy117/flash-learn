"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Compass,
  GraduationCap,
  LayoutDashboard,
  Library,
  Plus,
  Settings,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const workspaceNav = [
  { href: "/", icon: LayoutDashboard, label: "Library" },
  { href: "/decks", icon: Library, label: "Decks" },
  { href: "/study", icon: GraduationCap, label: "Study" },
  { href: "/paths", icon: Compass, label: "Learning paths" },
];

const accountNav = [{ href: "/settings", icon: Settings, label: "Settings" }];

function BrandMark() {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-primary">
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 text-primary-foreground"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2.5"
          y="3.5"
          width="11"
          height="9"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="2.5"
          y1="6.5"
          x2="13.5"
          y2="6.5"
          stroke="currentColor"
          strokeWidth="1.25"
        />
      </svg>
    </span>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onToggle = () => setMobileOpen((open) => !open);
    window.addEventListener("app:toggle-sidebar", onToggle);
    return () => window.removeEventListener("app:toggle-sidebar", onToggle);
  }, []);

  const closeMobile = () => setMobileOpen(false);

  const renderNavRow = (item: {
    href: string;
    icon: typeof LayoutDashboard;
    label: string;
  }) => {
    const isActive =
      pathname === item.href ||
      (item.href !== "/" && pathname.startsWith(item.href));
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={closeMobile}
        className={cn(
          "flex h-9 items-center gap-2.5 rounded-lg px-3 text-sm transition-colors duration-150",
          isActive
            ? "border border-sidebar-border bg-sidebar-accent font-medium text-foreground"
            : "border border-transparent font-normal text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground",
        )}
      >
        <span className="flex w-4 shrink-0 items-center justify-center">
          <Icon className="h-4 w-4" strokeWidth={1.5} />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col p-4">
      {/* Brand lockup */}
      <div className="px-2 pb-2 pt-1">
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 text-foreground"
          onClick={closeMobile}
        >
          <BrandMark />
          <span className="text-base font-medium tracking-tight">
            FlashLearn
          </span>
        </Link>
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 overflow-y-auto" aria-label="Main navigation">
        <p className="mt-6 mb-2 px-3 text-xs font-normal text-muted-foreground">
          Workspace
        </p>
        <div className="flex flex-col gap-1">
          {workspaceNav.map(renderNavRow)}
        </div>

        <p className="mt-6 mb-2 px-3 text-xs font-normal text-muted-foreground">
          Account
        </p>
        <div className="flex flex-col gap-1">
          {accountNav.map(renderNavRow)}
        </div>
      </nav>

      {/* Primary create action */}
      <div className="border-t border-sidebar-border pt-4">
        <Button
          className="h-9 w-full justify-start gap-2.5 rounded-lg px-3 text-sm font-medium"
          asChild
        >
          <Link href="/decks/new" onClick={closeMobile}>
            <span className="flex w-4 shrink-0 items-center justify-center">
              <Plus className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <span>New deck</span>
          </Link>
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="fixed left-0 top-0 z-40 hidden h-screen w-60 flex-col border-r border-sidebar-border bg-sidebar md:flex">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={closeMobile}
            className="absolute inset-0 bg-black/40"
          />
          <div className="relative z-10 flex h-full w-60 flex-col border-r border-sidebar-border bg-sidebar">
            <div className="flex justify-end px-4 pt-4">
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors duration-150 hover:bg-sidebar-accent hover:text-foreground"
                onClick={closeMobile}
                aria-label="Close menu"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="-mt-4 flex-1">{sidebarContent}</div>
          </div>
        </div>
      )}
    </>
  );
}
