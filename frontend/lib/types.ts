export type ReviewRating = "again" | "hard" | "good" | "easy";
export type CardState = "new" | "learning" | "review" | "relearning";
export type DeckType = "language" | "knowledge";
export type CardType = "basic" | "vocabulary" | "cloze" | "concept";
export type StudyMode = "flashcard" | "quiz" | "typing" | "cloze";
export type StudyScope = "due" | "cram-all" | "cram-hard";

export interface CardExample {
  sentence: string;
  translation?: string;
}

export interface CardMetadata {
  phonetic?: string;
  partOfSpeech?: string;
  examples?: CardExample[];
  synonyms?: string[];
  codeLanguage?: string;
  sourceRef?: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  deckId: string;
  cardType?: CardType;
  hint?: string | null;
  explanation?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  metadata?: CardMetadata;
  createdAt: Date;
  lastReviewed?: Date | null;
  nextReview?: Date | null;
  difficulty: "easy" | "medium" | "hard";
  repetitions: number;
  easeFactor: number;
  /** Stored SM-2 interval in days (0 = new card, due immediately). */
  intervalDays?: number;
  lapses?: number;
  state?: CardState;
}

export type StudyCardItem = Flashcard & {
  deckName?: string;
  deckType?: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
};

export interface Deck {
  id: string;
  name: string;
  topic: string;
  description?: string;
  deckType: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  tags?: string[];
  isPublic?: boolean;
  cardCount: number;
  dueCount?: number;
  newCount?: number;
  masteredCount?: number;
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
