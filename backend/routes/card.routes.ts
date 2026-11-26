import express from "express";
import multer from "multer";
import {
  createCardController,
  bulkCreateCardsController,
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
import { validateBody, validateParams } from "../middleware/validate";
import {
  createCardSchema,
  bulkCreateCardsSchema,
  updateCardSchema,
  reviewCardSchema,
  idParamSchema,
  deckIdParamSchema,
} from "../shared/schemas";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.post(
  "/",
  authMiddleware,
  validateBody(createCardSchema),
  createCardController,
);
router.post(
  "/bulk",
  authMiddleware,
  validateBody(bulkCreateCardsSchema),
  bulkCreateCardsController,
);
router.post(
  "/upload-image",
  authMiddleware,
  upload.single("image"),
  uploadCardImage,
);
router.get(
  "/deck/:deckId",
  authMiddleware,
  validateParams(deckIdParamSchema),
  getCards,
);
router.get(
  "/deck/:deckId/due",
  authMiddleware,
  validateParams(deckIdParamSchema),
  getDueCards,
);
router.get("/due/today", authMiddleware, getTodayDueCards);
router.get("/:id", authMiddleware, validateParams(idParamSchema), getCard);
router.put(
  "/:id",
  authMiddleware,
  validateParams(idParamSchema),
  validateBody(updateCardSchema),
  updateCardController,
);
router.delete(
  "/:id",
  authMiddleware,
  validateParams(idParamSchema),
  deleteCardController,
);
router.post(
  "/:id/review",
  authMiddleware,
  validateParams(idParamSchema),
  validateBody(reviewCardSchema),
  reviewCard,
);

export default router;
