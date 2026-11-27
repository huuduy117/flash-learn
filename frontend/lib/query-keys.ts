export const queryKeys = {
  decks: {
    all: ["decks"] as const,
    list: () => [...queryKeys.decks.all, "list"] as const,
    detail: (id: string | number) =>
      [...queryKeys.decks.all, "detail", String(id)] as const,
  },
  cards: {
    all: ["cards"] as const,
    byDeck: (deckId: string | number) =>
      [...queryKeys.cards.all, "deck", String(deckId)] as const,
    due: (deckId: string | number) =>
      [...queryKeys.cards.all, "deck", String(deckId), "due"] as const,
    todayDue: () => [...queryKeys.cards.all, "today-due"] as const,
  },
  stats: {
    all: ["stats"] as const,
  },
  user: {
    all: ["user"] as const,
    me: () => [...queryKeys.user.all, "me"] as const,
  },
  paths: {
    all: ["paths"] as const,
    list: () => [...queryKeys.paths.all, "list"] as const,
  },
  analytics: {
    all: ["analytics"] as const,
    overview: () => [...queryKeys.analytics.all, "overview"] as const,
  },
};
