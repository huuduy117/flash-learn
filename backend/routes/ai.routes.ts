import express from "express";
import multer from "multer";
import {
  applyLearningPath,
  evaluateCoachResponse,
  explainCard,
  generateCards,
  generateLearningPath,
  listLearningPaths,
  previewCards,
  previewCardsFromFile,
  removeLearningPath,
  roleplayTurn,
} from "../controllers/ai.controller";
import { authMiddleware } from "../middleware/auth";
import { aiInteractiveLimiter, aiLimiter } from "../middleware/rateLimit";
import { validateBody, validateParams } from "../middleware/validate";
import {
  aiCoachEvaluateSchema,
  aiExplainCardSchema,
  aiGenerateSchema,
  aiLearningPathSchema,
  aiPreviewSchema,
  aiRoleplaySchema,
  applyLearningPathSchema,
  idParamSchema,
} from "../shared/schemas";

const router = express.Router();

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.post(
  "/generate",
  authMiddleware,
  aiLimiter,
  validateBody(aiGenerateSchema),
  generateCards,
);

router.post(
  "/preview",
  authMiddleware,
  aiLimiter,
  validateBody(aiPreviewSchema),
  previewCards,
);

router.post(
  "/preview-file",
  authMiddleware,
  aiLimiter,
  uploadDocument.single("file"),
  previewCardsFromFile,
);

router.post(
  "/explain",
  authMiddleware,
  aiInteractiveLimiter,
  validateBody(aiExplainCardSchema),
  explainCard,
);

router.post(
  "/coach",
  authMiddleware,
  aiInteractiveLimiter,
  validateBody(aiCoachEvaluateSchema),
  evaluateCoachResponse,
);

router.post(
  "/roleplay",
  authMiddleware,
  aiInteractiveLimiter,
  validateBody(aiRoleplaySchema),
  roleplayTurn,
);

router.get("/paths", authMiddleware, listLearningPaths);

router.post(
  "/paths/generate",
  authMiddleware,
  aiLimiter,
  validateBody(aiLearningPathSchema),
  generateLearningPath,
);

router.post(
  "/paths/apply",
  authMiddleware,
  validateBody(applyLearningPathSchema),
  applyLearningPath,
);

router.delete(
  "/paths/:id",
  authMiddleware,
  validateParams(idParamSchema),
  removeLearningPath,
);

export default router;
