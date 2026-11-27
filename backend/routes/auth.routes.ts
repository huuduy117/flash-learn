import express from "express";
import {
  signup,
  signin,
  refresh,
  logout,
  getProfile,
  getProviders,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  changePassword,
  revokeAllSessions,
  googleOAuthStart,
  googleOAuthCallback,
} from "../controllers/auth.controller";
import { authMiddleware } from "../middleware/auth";
import { validateBody } from "../middleware/validate";
import {
  forgotPasswordLimiter,
  refreshLimiter,
  signinLimiter,
  signupLimiter,
  verifyResendLimiter,
} from "../middleware/rateLimit";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  signinSchema,
  signupSchema,
  verifyEmailSchema,
} from "../shared/schemas";

const router = express.Router();

router.get("/providers", getProviders);

router.post("/signup", signupLimiter, validateBody(signupSchema), signup);
router.post("/signin", signinLimiter, validateBody(signinSchema), signin);

router.post("/refresh", refreshLimiter, refresh);
router.post("/logout", logout);

router.get("/profile", authMiddleware, getProfile);

router.post("/verify-email", validateBody(verifyEmailSchema), verifyEmail);
router.post(
  "/resend-verification",
  authMiddleware,
  verifyResendLimiter,
  resendVerification,
);

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  validateBody(forgotPasswordSchema),
  forgotPassword,
);
router.post(
  "/reset-password",
  signinLimiter,
  validateBody(resetPasswordSchema),
  resetPassword,
);
router.post(
  "/change-password",
  authMiddleware,
  validateBody(changePasswordSchema),
  changePassword,
);
router.post("/revoke-all-sessions", authMiddleware, revokeAllSessions);

router.get("/oauth/google", googleOAuthStart);
router.get("/oauth/google/callback", googleOAuthCallback);

export default router;
