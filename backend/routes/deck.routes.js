import express from "express";
import { createDeckController, getDecks, getDeck, updateDeckController, deleteDeckController, } from "../controllers/deck.controller";
import { authMiddleware } from "../middleware/auth";
const router = express.Router();
router.post("/", authMiddleware, createDeckController);
router.get("/", authMiddleware, getDecks);
router.get("/:id", authMiddleware, getDeck);
router.put("/:id", authMiddleware, updateDeckController);
router.delete("/:id", authMiddleware, deleteDeckController);
export default router;
//# sourceMappingURL=deck.routes.js.map