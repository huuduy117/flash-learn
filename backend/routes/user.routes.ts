import express from "express";
import multer from "multer";
import { authMiddleware } from "../middleware/auth";
import { getMe, updateMe, uploadAvatar } from "../controllers/user.controller";

const router = express.Router();

// multer: store file in memory (buffer) — no disk writes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

router.get("/me", authMiddleware, getMe);
router.put("/me", authMiddleware, updateMe);
router.post("/avatar", authMiddleware, upload.single("avatar"), uploadAvatar);

export default router;
