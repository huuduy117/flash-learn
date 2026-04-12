import express from "express";
import { createCardController, getCards, getCard, updateCardController, deleteCardController, reviewCard, } from "../controllers/card.controller";
import { authMiddleware } from "../middleware/auth";
const router = express.Router();
router.post("/", authMiddleware, createCardController);
router.get("/deck/:deckId", authMiddleware, getCards);
router.get("/:id", authMiddleware, getCard);
router.put("/:id", authMiddleware, updateCardController);
router.delete("/:id", authMiddleware, deleteCardController);
router.post("/:id/review", authMiddleware, reviewCard);
export default router;
//# sourceMappingURL=card.routes.js.map