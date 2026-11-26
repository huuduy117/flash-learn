import express from "express";
import multer from "multer";
import { authMiddleware } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import {
  getMe,
  updateMe,
  uploadAvatar,
  deleteMe,
} from "../controllers/user.controller";
import { updateProfileSchema } from "../shared/schemas";

const router = express.Router();

// multer: store file in memory (buffer) — no disk writes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

router.get("/me", authMiddleware, getMe);
router.put("/me", authMiddleware, validateBody(updateProfileSchema), updateMe);
router.delete("/me", authMiddleware, deleteMe);
router.post("/avatar", authMiddleware, upload.single("avatar"), uploadAvatar);

export default router;
