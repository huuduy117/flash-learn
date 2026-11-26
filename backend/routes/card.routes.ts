import express from "express";
import multer from "multer";
import {
  createCardController,
  getCards,
  getCard,
  updateCardController,
  deleteCardController,
  reviewCard,
  getDueCards,
  getTodayDueCards,
  uploadCardImage,
} from "../controllers/card.controller";
import { authMiddleware } from "../middleware/auth";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.post("/", authMiddleware, createCardController);
router.post(
  "/upload-image",
  authMiddleware,
  upload.single("image"),
  uploadCardImage,
);
router.get("/deck/:deckId", authMiddleware, getCards);
router.get("/deck/:deckId/due", authMiddleware, getDueCards);
router.get("/due/today", authMiddleware, getTodayDueCards);
router.get("/:id", authMiddleware, getCard);
router.put("/:id", authMiddleware, updateCardController);
router.delete("/:id", authMiddleware, deleteCardController);
router.post("/:id/review", authMiddleware, reviewCard);

export default router;
