import express from "express";
import multer from "multer";
import {
  createDeckController,
  getDecks,
  getDeck,
  updateDeckController,
  deleteDeckController,
} from "../controllers/deck.controller";
import {
  commitImportController,
  exportDeckController,
  previewImportController,
} from "../controllers/import-export.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody, validateParams } from "../middleware/validate";
import {
  createDeckSchema,
  updateDeckSchema,
  idParamSchema,
  importCommitSchema,
} from "../shared/schemas";

const router = express.Router();

const uploadImport = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.post(
  "/import/preview",
  authMiddleware,
  uploadImport.single("file"),
  previewImportController,
);
router.post(
  "/import/commit",
  authMiddleware,
  validateBody(importCommitSchema),
  commitImportController,
);

router.post(
  "/",
  authMiddleware,
  validateBody(createDeckSchema),
  createDeckController,
);
router.get("/", authMiddleware, getDecks);
router.get(
  "/:id/export",
  authMiddleware,
  validateParams(idParamSchema),
  exportDeckController,
);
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
