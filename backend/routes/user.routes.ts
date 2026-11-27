import express from "express";
import multer from "multer";
import { authMiddleware } from "../middleware/auth";
import { aiLimiter } from "../middleware/rateLimit";
import { validateBody } from "../middleware/validate";
import {
  getMe,
  updateMe,
  uploadAvatar,
  deleteMe,
  updatePreferences,
  completeOnboarding,
  exportMe,
} from "../controllers/user.controller";
import {
  onboardingCompleteSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from "../shared/schemas";

const router = express.Router();

// multer: store file in memory (buffer) — no disk writes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

router.get("/me", authMiddleware, getMe);
router.put("/me", authMiddleware, validateBody(updateProfileSchema), updateMe);
router.delete("/me", authMiddleware, deleteMe);
router.get("/me/export", authMiddleware, exportMe);
router.put(
  "/preferences",
  authMiddleware,
  validateBody(updatePreferencesSchema),
  updatePreferences,
);
const onboardingAiLimiter: express.RequestHandler = (req, res, next) => {
  if (req.body?.useAi === true) {
    return aiLimiter(req, res, next);
  }
  return next();
};

router.post(
  "/onboarding",
  authMiddleware,
  validateBody(onboardingCompleteSchema),
  onboardingAiLimiter,
  completeOnboarding,
);
router.post("/avatar", authMiddleware, upload.single("avatar"), uploadAvatar);

export default router;
