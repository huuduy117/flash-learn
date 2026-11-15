import express from "express";
import {
  createCardController,
  getCards,
  getCard,
  updateCardController,
  deleteCardController,
  reviewCard,
  getDueCards,
} from "../controllers/card.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody, validateParams } from "../middleware/validate";
import {
  createCardSchema,
  updateCardSchema,
  reviewCardSchema,
  idParamSchema,
  deckIdParamSchema,
} from "../shared/schemas";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  validateBody(createCardSchema),
  createCardController,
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
