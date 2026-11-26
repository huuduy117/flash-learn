import express from "express";
import {
  signup,
  signin,
  refresh,
  logout,
  getProfile,
} from "../controllers/auth.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import {
  refreshLimiter,
  signinLimiter,
  signupLimiter,
} from "../middleware/rateLimit";
import { signupSchema, signinSchema } from "../shared/schemas";

const router = express.Router();

router.post("/signup", signupLimiter, validateBody(signupSchema), signup);
router.post("/signin", signinLimiter, validateBody(signinSchema), signin);

router.post("/refresh", refreshLimiter, refresh);
router.post("/logout", logout);

router.get("/profile", authMiddleware, getProfile);

export default router;
