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

export type AiExplainStyle = "eli5" | "examples" | "compare" | "mnemonic";
export type AiCoachMode = "sentence" | "feynman";

export interface DraftFlashcard {
  front: string;
  back: string;
  cardType?: CardType;
  difficulty?: "easy" | "medium" | "hard";
  hint?: string | null;
  explanation?: string | null;
  metadata?: CardMetadata;
}

export interface AiPreviewResponse {
  message: string;
  model: string;
  summary: string;
  fileName?: string;
  fileType?: "txt" | "md" | "pdf";
  truncated?: boolean;
  cards: DraftFlashcard[];
}

export interface AiExplainResponse {
  model: string;
  style: AiExplainStyle;
  title: string;
  explanation: string;
  keyPoints: string[];
  examples: string[];
}

export interface AiCoachResponse {
  model: string;
  mode: AiCoachMode;
  score: number;
  verdict: "excellent" | "good" | "needs_work";
  strengths: string[];
  improvements: string[];
  correctedOrIdeal: string;
  tips: string[];
}

export interface AiRoleplayMessage {
  role: "user" | "assistant";
  content: string;
  translation?: string;
  feedback?: string;
}

export interface AiRoleplaySuggestedCard {
  front: string;
  back: string;
  phonetic?: string;
  exampleSentence?: string;
}

export interface AiRoleplayResponse {
  model: string;
  reply: string;
  translation?: string;
  feedback?: string;
  suggestedCards: AiRoleplaySuggestedCard[];
}

export interface LearningPathModuleCardDraft {
  front: string;
  back: string;
  phonetic?: string;
  partOfSpeech?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
  hint?: string;
  explanation?: string;
  cardType?: CardType;
}

export interface LearningPathModuleDraft {
  title: string;
  topic: string;
  description: string;
  objectives: string[];
  cards: LearningPathModuleCardDraft[];
}

export interface GeneratedLearningPath {
  title: string;
  goal: string;
  track: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  overview: string;
  modules: LearningPathModuleDraft[];
}

export interface SavedLearningPathModule {
  title: string;
  topic: string;
  description: string;
  objectives: string[];
  deckId: number;
  cardCount: number;
}

export interface SavedLearningPath {
  id: string;
  title: string;
  goal: string;
  track: DeckType;
  sourceLang?: string | null;
  targetLang?: string | null;
  level?: string | null;
  overview: string;
  modules: SavedLearningPathModule[];
  createdAt: string | Date;
}
