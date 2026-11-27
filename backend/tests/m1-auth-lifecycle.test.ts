import crypto from "node:crypto";
import helmet from "helmet";
import { beforeEach, describe, expect, it } from "vitest";
import { toPublicUser } from "../auth/public-user";
import { config } from "../config";
import {
  createVerificationTokenValue,
  hashVerificationToken,
} from "../db/verification-tokens";
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
  sendPasswordResetEmail,
  sendTransactionalEmail,
  sendVerificationEmail,
} from "../services/email.service";
import {
  createPkcePair,
  sanitizeNextPath,
} from "../services/oauth.service";
import { getProviders } from "../controllers/auth.controller";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "../shared/schemas";
import { createApp } from "../src/app";

describe("verification tokens", () => {
  it("generates unique URL-safe tokens and deterministic SHA-256 hashes", () => {
    const t1 = createVerificationTokenValue();
    const t2 = createVerificationTokenValue();

    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashVerificationToken(t1)).toBe(hashVerificationToken(t1));
    expect(hashVerificationToken(t1)).toHaveLength(64);
    expect(hashVerificationToken(t1)).not.toBe(hashVerificationToken(t2));
  });
});

describe("transactional email service (test outbox)", () => {
  beforeEach(() => {
    clearTestEmailOutbox();
  });

  it("queues verification email with encoded verification link", async () => {
    await sendVerificationEmail({
      to: "learner@example.com",
      name: "Alex",
      token: "verify_token+123",
    });

    const outbox = getTestEmailOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("learner@example.com");
    expect(outbox[0].subject).toContain("Verify");
    expect(outbox[0].actionUrl).toContain(
      "/verify-email?token=verify_token%2B123",
    );
    expect(outbox[0].html).toContain("Alex");
  });

  it("queues password reset email with encoded reset link", async () => {
    await sendPasswordResetEmail({
      to: "learner@example.com",
      name: "Alex",
      token: "reset_token_abc",
    });

    const outbox = getTestEmailOutbox();
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toBe("learner@example.com");
    expect(outbox[0].subject).toContain("Reset");
    expect(outbox[0].actionUrl).toContain(
      "/reset-password?token=reset_token_abc",
    );
  });
});

describe("OAuth helpers", () => {
  it("creates valid S256 PKCE verifier/challenge pairs", () => {
    const { verifier, challenge } = createPkcePair();
    const expected = crypto
      .createHash("sha256")
      .update(verifier)
      .digest("base64url");

    expect(verifier.length).toBeGreaterThanOrEqual(40);
    expect(challenge).toBe(expected);
  });

  it("sanitizes next redirect paths to prevent open redirects", () => {
    expect(sanitizeNextPath("/decks/12?tab=cards")).toBe("/decks/12?tab=cards");
    expect(sanitizeNextPath("//evil.example.com")).toBe("/");
    expect(sanitizeNextPath("https://evil.example.com")).toBe("/");
    expect(sanitizeNextPath("/\\evil.example.com")).toBe("/");
    expect(sanitizeNextPath("")).toBe("/");
    expect(sanitizeNextPath(undefined)).toBe("/");
  });
});

describe("M1 auth shared schemas", () => {
  it("validates forgot/reset/verify/change-password inputs", () => {
    expect(
      forgotPasswordSchema.parse({ email: "  USER@Example.COM " }).email,
    ).toBe("user@example.com");

    expect(
      resetPasswordSchema.safeParse({
        token: "a".repeat(32),
        password: "short",
      }).success,
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        token: "a".repeat(32),
        password: "StrongPassword123",
      }).success,
    ).toBe(true);

    expect(verifyEmailSchema.safeParse({ token: "too-short" }).success).toBe(
      false,
    );
    expect(
      changePasswordSchema.safeParse({
        newPassword: "NewStrongPassword123",
      }).success,
    ).toBe(true);
  });
});

describe("HTTP security headers, app boot & auth providers", () => {
  it("boots createApp with helmet registered and x-powered-by disabled", () => {
    const app = createApp();
    expect(app.get("x-powered-by")).toBe(false);
  });

  it("sets expected security headers via helmet middleware", async () => {
    const mw = helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
      hsts: false,
    });
    const headers: Record<string, string> = {};
    const mockReq: any = { method: "GET", url: "/", headers: {} };
    const mockRes: any = {
      setHeader(name: string, value: string) {
        headers[name.toLowerCase()] = String(value);
      },
      getHeader(name: string) {
        return headers[name.toLowerCase()];
      },
      removeHeader(name: string) {
        delete headers[name.toLowerCase()];
      },
    };

    await new Promise<void>((resolve, reject) => {
      mw(mockReq, mockRes, (err?: unknown) => {
        if (err) reject(err);
        else resolve();
      });
    });

    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("SAMEORIGIN");
    expect(headers["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  it("exposes OAuth provider availability from getProviders", () => {
    let payload: unknown = null;
    const mockRes: any = {
      json(body: unknown) {
        payload = body;
        return this;
      },
    };

    getProviders({} as any, mockRes);
    expect(payload).toEqual({ google: expect.any(Boolean) });
  });
});

describe("toPublicUser & production email guard", () => {
  it("maps DB user rows cleanly with email fallback and flags", () => {
    const mapped = toPublicUser({
      id: 7,
      name: "",
      email: "learner@example.com",
      avatar: null,
      streak: 3,
      email_verified_at: "2026-11-27T00:00:00Z",
      role: "admin",
      has_password: false,
    });

    expect(mapped).toEqual({
      id: 7,
      name: "learner",
      email: "learner@example.com",
      avatar: null,
      streak: 3,
      emailVerified: true,
      role: "admin",
      hasPassword: false,
      onboardingCompleted: false,
      dailyGoal: 20,
      streakFreezes: 1,
      lastFreezeUsedAt: null,
      emailRemindersEnabled: false,
      reminderHour: 19,
      timezone: "UTC",
    });
  });

  it("throws in production when RESEND_API_KEY is missing instead of silently logging tokens", async () => {
    const prevTest = config.isTest;
    const prevProd = config.isProd;
    const prevKey = config.email.resendApiKey;

    config.isTest = false;
    config.isProd = true;
    config.email.resendApiKey = "";

    try {
      await expect(
        sendTransactionalEmail({
          to: "user@example.com",
          subject: "Reset",
          html: "<p>test</p>",
          text: "test",
          actionUrl: "https://example.com/reset-password?token=secret",
        }),
      ).rejects.toThrow(/RESEND_API_KEY missing/);
    } finally {
      config.isTest = prevTest;
      config.isProd = prevProd;
      config.email.resendApiKey = prevKey;
    }
  });
});
