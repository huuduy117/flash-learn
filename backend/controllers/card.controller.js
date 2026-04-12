import { createCard, getCardsByDeckId, getCardById, updateCard, deleteCard, updateCardReview, getDeckById, } from "../db/queries";
export const createCardController = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { deckId, front, back, difficulty } = req.body;
        if (!deckId || !front || !back) {
            return res.status(400).json({ message: "Missing required fields" });
        }
        // Verify deck ownership
        const deck = await getDeckById(deckId);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        const result = await createCard(deckId, front, back, difficulty || "medium");
        const cardId = result.insertId;
        return res.status(201).json({
            message: "Card created successfully",
            card: {
                id: cardId,
                deckId,
                front,
                back,
                difficulty: difficulty || "medium",
                repetitions: 0,
            },
        });
    }
    catch (error) {
        console.error("Create card error:", error);
        return res.status(500).json({ message: "Failed to create card", error });
    }
};
export const getCards = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { deckId } = req.params;
        // Verify deck ownership
        const deck = await getDeckById(parseInt(deckId));
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        const cards = await getCardsByDeckId(parseInt(deckId));
        const mapDifficulty = (difficulty) => {
            if (difficulty === "easy" ||
                difficulty === "medium" ||
                difficulty === "hard")
                return difficulty;
            return "medium";
        };
        // Map DB card columns (id, deck_id, front, back, difficulty) to frontend Flashcard shape.
        const mappedCards = cards.map((c) => ({
            id: String(c.id),
            deckId: String(c.deck_id),
            front: c.front,
            back: c.back,
            difficulty: mapDifficulty(c.difficulty),
            repetitions: c.repetitions ?? 0,
            createdAt: new Date(c.created_at || Date.now()),
        }));
        return res.json({
            message: "Cards retrieved successfully",
            cards: mappedCards,
        });
    }
    catch (error) {
        console.error("Get cards error:", error);
        return res.status(500).json({ message: "Failed to get cards", error });
    }
};
export const getCard = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const card = await getCardById(parseInt(id));
        if (!card) {
            return res.status(404).json({ message: "Card not found" });
        }
        // Verify deck ownership
        const deck = await getDeckById(card.deck_id);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        return res.json({
            message: "Card retrieved successfully",
            card: {
                ...card,
                id: String(card.id),
                deckId: String(card.deck_id),
                difficulty: card.difficulty === "easy" ||
                    card.difficulty === "hard" ||
                    card.difficulty === "medium"
                    ? card.difficulty
                    : "medium",
                repetitions: card.repetitions ?? 0,
                createdAt: new Date(card.created_at || Date.now()),
            },
        });
    }
    catch (error) {
        console.error("Get card error:", error);
        return res.status(500).json({ message: "Failed to get card", error });
    }
};
export const updateCardController = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        const { front, back, difficulty } = req.body;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        if (!front || !back) {
            return res.status(400).json({ message: "Front and back are required" });
        }
        const card = await getCardById(parseInt(id));
        if (!card) {
            return res.status(404).json({ message: "Card not found" });
        }
        // Verify deck ownership
        const deck = await getDeckById(card.deck_id);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        await updateCard(parseInt(id), front, back, difficulty);
        // Return updated card
        const updatedCard = await getCardById(parseInt(id));
        return res.json({
            message: "Card updated successfully",
            card: {
                id: String(updatedCard.id),
                deckId: String(updatedCard.deck_id),
                front: updatedCard.front,
                back: updatedCard.back,
                difficulty: updatedCard.difficulty === "easy" ||
                    updatedCard.difficulty === "hard" ||
                    updatedCard.difficulty === "medium"
                    ? updatedCard.difficulty
                    : "medium",
                repetitions: updatedCard.repetitions ?? 0,
                createdAt: new Date(updatedCard.created_at || Date.now()),
            },
        });
    }
    catch (error) {
        console.error("Update card error:", error);
        return res.status(500).json({ message: "Failed to update card", error });
    }
};
export const deleteCardController = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const card = await getCardById(parseInt(id));
        if (!card) {
            return res.status(404).json({ message: "Card not found" });
        }
        // Verify deck ownership
        const deck = await getDeckById(card.deck_id);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        await deleteCard(parseInt(id));
        return res.json({
            message: "Card deleted successfully",
            cardId: parseInt(id),
        });
    }
    catch (error) {
        console.error("Delete card error:", error);
        return res.status(500).json({ message: "Failed to delete card", error });
    }
};
export const reviewCard = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        const { difficulty } = req.body;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        if (!difficulty || !["easy", "medium", "hard"].includes(difficulty)) {
            return res.status(400).json({ message: "Invalid difficulty" });
        }
        const card = await getCardById(parseInt(id));
        if (!card) {
            return res.status(404).json({ message: "Card not found" });
        }
        // Verify deck ownership
        const deck = await getDeckById(card.deck_id);
        if (!deck || deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        await updateCardReview(parseInt(id), difficulty);
        return res.json({
            message: "Card review recorded",
        });
    }
    catch (error) {
        console.error("Review card error:", error);
        return res.status(500).json({ message: "Failed to review card", error });
    }
};
//# sourceMappingURL=card.controller.js.map