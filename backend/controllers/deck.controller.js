import { createDeck, getDecksByUserId, getDeckById, updateDeck, deleteDeck, } from "../db/queries";
export const createDeckController = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const { name, topic, description, color } = req.body;
        if (!name) {
            return res.status(400).json({ message: "Deck name is required" });
        }
        const result = await createDeck(userId, name, topic, description, color);
        const deckId = result.insertId;
        return res.status(201).json({
            message: "Deck created successfully",
            deck: {
                id: deckId,
                name,
                topic,
                description,
                color,
                cardCount: 0,
                userId,
            },
        });
    }
    catch (error) {
        console.error("Create deck error:", error);
        return res.status(500).json({ message: "Failed to create deck", error });
    }
};
export const getDecks = async (req, res) => {
    try {
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const decks = await getDecksByUserId(userId);
        const mappedDecks = decks.map((d) => ({
            id: d.id,
            name: d.name || "",
            topic: d.topic || "",
            description: d.description || "",
            color: d.color || null,
            cardCount: d.cardCount ?? 0,
            userId: d.user_id,
            lastStudied: d.lastStudied || null,
        }));
        return res.json({
            message: "Decks retrieved successfully",
            decks: mappedDecks,
        });
    }
    catch (error) {
        console.error("Get decks error:", error);
        return res.status(500).json({ message: "Failed to get decks", error });
    }
};
export const getDeck = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const deck = await getDeckById(parseInt(id));
        if (!deck) {
            return res.status(404).json({ message: "Deck not found" });
        }
        // Check ownership
        if (deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        return res.json({
            message: "Deck retrieved successfully",
            deck: {
                ...deck,
                name: deck.name || "",
                topic: deck.topic || "",
                description: deck.description || "",
                color: deck.color || null,
                userId: deck.user_id,
                cardCount: deck.cardCount ?? 0,
                lastStudied: deck.lastStudied || null,
            },
        });
    }
    catch (error) {
        console.error("Get deck error:", error);
        return res.status(500).json({ message: "Failed to get deck", error });
    }
};
export const updateDeckController = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        const { name, topic, description, color } = req.body;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        if (!name) {
            return res.status(400).json({ message: "Deck name is required" });
        }
        const deck = await getDeckById(parseInt(id));
        if (!deck) {
            return res.status(404).json({ message: "Deck not found" });
        }
        // Check ownership
        if (deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        await updateDeck(parseInt(id), name, topic, description, color);
        // Return updated deck
        const updatedDeck = await getDeckById(parseInt(id));
        return res.json({
            message: "Deck updated successfully",
            deck: {
                ...updatedDeck,
                name: updatedDeck.name || "",
                topic: updatedDeck.topic || "",
                description: updatedDeck.description || "",
                color: updatedDeck.color || null,
                userId: updatedDeck.user_id,
                cardCount: updatedDeck.cardCount ?? 0,
                lastStudied: updatedDeck.lastStudied || null,
            },
        });
    }
    catch (error) {
        console.error("Update deck error:", error);
        return res.status(500).json({ message: "Failed to update deck", error });
    }
};
export const deleteDeckController = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.userId;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }
        const deck = await getDeckById(parseInt(id));
        if (!deck) {
            return res.status(404).json({ message: "Deck not found" });
        }
        // Check ownership
        if (deck.user_id !== userId) {
            return res.status(403).json({ message: "Forbidden" });
        }
        await deleteDeck(parseInt(id));
        return res.json({
            message: "Deck deleted successfully",
            deckId: parseInt(id),
        });
    }
    catch (error) {
        console.error("Delete deck error:", error);
        return res.status(500).json({ message: "Failed to delete deck", error });
    }
};
//# sourceMappingURL=deck.controller.js.map