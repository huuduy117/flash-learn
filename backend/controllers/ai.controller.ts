import { Response } from "express";
import { AuthRequest } from "../middleware/auth";
import { getDeckById, createCard } from "../db/queries";

// Mock OpenAI for now (you'll need to set up real OpenAI API)
const generateCardsWithAI = async (topic: string, count: number = 5) => {
  // This is a mock implementation
  // In production, replace with actual OpenAI API call
  const mockCards = [
    {
      front: `What is ${topic}?`,
      back: `${topic} is a fundamental concept in learning.`,
    },
    {
      front: `How do you use ${topic}?`,
      back: `${topic} can be used by applying key principles consistently.`,
    },
    {
      front: `Why is ${topic} important?`,
      back: `${topic} is important because it builds foundational knowledge.`,
    },
  ];

  return mockCards.slice(0, count);
};

export const generateCards = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const { deckId, topic, count } = req.body;

    if (!deckId || !topic) {
      return res
        .status(400)
        .json({ message: "Deck ID and topic are required" });
    }

    // Verify deck ownership
    const deck = await getDeckById(parseInt(deckId));
    if (!deck || deck.user_id !== userId) {
      return res.status(403).json({ message: "Forbidden" });
    }

    // Generate cards with AI
    const generatedCards = await generateCardsWithAI(topic, count || 5);

    // Insert cards into database
    const cards = [];
    for (const card of generatedCards) {
      const result = await createCard(
        parseInt(deckId),
        card.front,
        card.back,
        "medium",
      );
      cards.push({
        id: (result as any).insertId,
        ...card,
      });
    }

    return res.status(201).json({
      message: "Cards generated and created successfully",
      cards,
    });
  } catch (error) {
    console.error("Generate cards error:", error);
    return res.status(500).json({ message: "Failed to generate cards", error });
  }
};
