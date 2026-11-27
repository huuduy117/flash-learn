import apiClient from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-handler";

export interface StudyStats {
  streak: number;
  totalCards: number;
  totalDueCards?: number;
  studiedToday: number;
  studyDates: string[]; // "YYYY-MM-DD" strings, last 30 days
  lastStudyDate: string | null;
  dailyGoal?: number;
  goalProgress?: number;
  streakFreezes?: number;
  lastFreezeUsedAt?: string | null;
}

export interface CreateSessionRequest {
  deckId: number;
  correctAnswers: number;
  totalCards: number;
}

export interface CreateSessionResponse {
  message: string;
  session: {
    id: number;
    userId: number;
    deckId: number;
    correctAnswers: number;
    totalCards: number;
  };
  streak: number;
}

export const sessionService = {
  /**
   * Save a completed study session to the backend.
   * Also triggers streak update on the server.
   */
  async createSession(data: CreateSessionRequest): Promise<CreateSessionResponse> {
    try {
      const response = await apiClient.post<CreateSessionResponse>("/api/sessions", data);
      return response.data;
    } catch (error) {
      // Non-fatal: don't crash the study completion screen if this fails
      console.error("[SessionService] Failed to save session:", getErrorMessage(error));
      throw new Error(getErrorMessage(error));
    }
  },

  /**
   * Fetch aggregated stats for the current user:
   * streak, totalCards, studiedToday, studyDates
   */
  async getStats(): Promise<StudyStats> {
    try {
      const response = await apiClient.get<{ message: string; stats: StudyStats }>("/api/sessions/stats");
      return response.data.stats;
    } catch (error) {
      console.error("[SessionService] Failed to fetch stats:", getErrorMessage(error));
      // Return safe defaults so the UI doesn't crash
      return {
        streak: 0,
        totalCards: 0,
        totalDueCards: 0,
        studiedToday: 0,
        studyDates: [],
        lastStudyDate: null,
      };
    }
  },
};
