import apiClient from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-handler";
import type { DeckType } from "@/lib/types";

export interface AnalyticsOverview {
  summary: {
    streak: number;
    dailyGoal: number;
    studiedToday: number;
    goalProgress: number;
    streakFreezes: number;
    lastFreezeUsedAt: string | null;
    totalCards: number;
    dueNow: number;
    totalReviews7d: number;
    totalReviews30d: number;
    retention7d: number | null;
    retention30d: number | null;
    avgResponseTimeMs: number | null;
  };
  dailyReviews: Array<{ date: string; count: number; passed: number }>;
  dueForecast: Array<{ date: string; count: number }>;
  cardStates: {
    new: number;
    learning: number;
    review: number;
    relearning: number;
  };
  heatmap: Array<{ date: string; count: number }>;
  weakestDecks: Array<{
    id: number;
    name: string;
    topic: string;
    deckType: DeckType;
    totalCards: number;
    dueCount: number;
    lapses: number;
    avgEase: number;
  }>;
}

export const analyticsService = {
  async getOverview(): Promise<AnalyticsOverview> {
    try {
      const response = await apiClient.get<AnalyticsOverview>(
        "/api/analytics/overview",
      );
      return response.data;
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  },
};
