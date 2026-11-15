import express from "express";
import {
  createDeckController,
  getDecks,
  getDeck,
  updateDeckController,
  deleteDeckController,
} from "../controllers/deck.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody, validateParams } from "../middleware/validate";
import {
  createDeckSchema,
  updateDeckSchema,
  idParamSchema,
} from "../shared/schemas";

const router = express.Router();

router.post(
  "/",
  authMiddleware,
  validateBody(createDeckSchema),
  createDeckController,
);
router.get("/", authMiddleware, getDecks);
router.get("/:id", authMiddleware, validateParams(idParamSchema), getDeck);
router.put(
  "/:id",
  authMiddleware,
  validateParams(idParamSchema),
  validateBody(updateDeckSchema),
  updateDeckController,
);
router.delete(
  "/:id",
  authMiddleware,
  validateParams(idParamSchema),
  deleteDeckController,
);

export default router;
