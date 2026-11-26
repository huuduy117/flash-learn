"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { StudySessionRunner } from "@/components/study-session-runner";
import { useAuth } from "@/context/auth-context";
import { useTodayDueCards } from "@/hooks/use-cards";

export default function TodayStudyPage() {
  const router = useRouter();
  const { isAuthenticated, isInitializing } = useAuth();
  const { data: todayCards = [], isLoading: isCardsLoading } =
    useTodayDueCards(100);

  useEffect(() => {
    if (!isInitializing && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isInitializing, router]);

  if (isInitializing || isCardsLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <p className="text-muted-foreground">Loading today&apos;s due cards...</p>
      </div>
    );
  }

  return (
    <StudySessionRunner
      title="Today's Review"
      backHref="/study"
      backLabel="Back to Study Hub"
      dueCards={todayCards}
      allCards={todayCards}
      isMultiDeck
      initialScope="due"
    />
  );
}
