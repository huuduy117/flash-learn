export interface Flashcard {
  id: string;
  front: string;
  back: string;
  deckId: string;
  createdAt: Date;
  lastReviewed?: Date;
  nextReview?: Date;
  difficulty: "easy" | "medium" | "hard";
  repetitions: number;
  easeFactor: number;
  /** Stored SM-2 interval in days (0 = new card, due immediately). */
  intervalDays?: number;
}

export interface Deck {
  id: string;
  name: string;
  topic: string;
  description?: string;
  cardCount: number;
  createdAt: Date;
  lastStudied?: Date;
  color?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  role?: string;
  streak: number;
  totalCards: number;
  studiedToday: number;
}

export interface StudySession {
  deckId: string;
  currentCardIndex: number;
  totalCards: number;
  correctAnswers: number;
  startedAt: Date;
}

export interface StreakDay {
  date: Date;
  studied: boolean;
}
