import express from "express";
import { generateCards } from "../controllers/ai.controller";
import { authMiddleware } from "../middleware/auth";
const router = express.Router();
router.post("/generate", authMiddleware, generateCards);
export default router;
//# sourceMappingURL=ai.routes.js.map