import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  clearTestEmailOutbox,
  getTestEmailOutbox,
} from "../services/email.service";
import {
  cookieValue,
  hasCookieFlag,
  newAgent,
  signupAgent,
  truncateAll,
} from "./helpers/api";

beforeAll(async () => {
  await truncateAll();
});

beforeEach(() => {
  clearTestEmailOutbox();
});

const extractTokenFromActionUrl = (url?: string): string => {
  if (!url) return "";
  return new URL(url).searchParams.get("token") ?? "";
};

describe("POST /api/auth/signup", () => {
  it("creates a user and sets httpOnly access + refresh cookies", async () => {
    const agent = newAgent();
    const { response, email, name } = await signupAgent(agent);

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ email, name });
    expect(response.body.token).toBeUndefined();

    const access = cookieValue(response, "fl_access");
    const refresh = cookieValue(response, "fl_refresh");

    expect(access).toBeTruthy();
    expect(refresh).toBeTruthy();
    expect(hasCookieFlag(response, "fl_access", "HttpOnly")).toBe(true);
    expect(hasCookieFlag(response, "fl_refresh", "HttpOnly")).toBe(true);
    expect(hasCookieFlag(response, "fl_refresh", "Path=/api/auth")).toBe(true);
  });

  it("rejects a weak password with a validation error", async () => {
    const response = await newAgent()
      .post("/api/auth/signup")
      .send({ name: "Weak", email: "weak@example.com", password: "short" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
    expect(response.body.errors?.[0]?.path).toBe("password");
  });

  it("rejects malformed emails", async () => {
    const response = await newAgent()
      .post("/api/auth/signup")
      .send({ name: "Noat", email: "not-an-email", password: "Sup3rSecret!" });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe("VALIDATION_ERROR");
  });

  it("returns 409 for a duplicate email (case-insensitive)", async () => {
    const agent = newAgent();
    const { email } = await signupAgent(agent, {
      email: "duplicate@example.com",
    });

    const response = await newAgent()
      .post("/api/auth/signup")
      .send({ name: "Clone", email: email.toUpperCase(), password: "Sup3rSecret!" });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe("EMAIL_TAKEN");
  });
});

describe("session lifecycle", () => {
  it("reads the profile from the cookie and rejects requests without one", async () => {
    const agent = newAgent();
    const { email } = await signupAgent(agent);

    const profile = await agent.get("/api/auth/profile");
    expect(profile.status).toBe(200);
    expect(profile.body.user.email).toBe(email);

    const anonymous = await newAgent().get("/api/auth/profile");
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.code).toBe("NO_TOKEN");
  });

  it("signs in and rejects a wrong password without leaking the account", async () => {
    const agent = newAgent();
    const { email, password } = await signupAgent(agent);

    const wrong = await newAgent()
      .post("/api/auth/signin")
      .send({ email, password: `${password}x` });
    expect(wrong.status).toBe(401);
    expect(wrong.body.message).toBe("Invalid credentials");

    const missing = await newAgent()
      .post("/api/auth/signin")
      .send({ email: "nobody@example.com", password: "whatever1" });
    expect(missing.status).toBe(401);
    expect(missing.body.message).toBe("Invalid credentials");

    const ok = await newAgent()
      .post("/api/auth/signin")
      .send({ email, password });
    expect(ok.status).toBe(200);
    expect(cookieValue(ok, "fl_access")).toBeTruthy();
    expect(cookieValue(ok, "fl_refresh")).toBeTruthy();
  });

  it("rotates refresh tokens and detects replay", async () => {
    const agent = newAgent();
    const signup = await signupAgent(agent);
    const oldRefresh = cookieValue(signup.response, "fl_refresh");
    expect(oldRefresh).toBeTruthy();

    // Normal rotation: old token -> new token.
    const rotated = await agent.post("/api/auth/refresh");
    expect(rotated.status).toBe(200);
    const newRefresh = cookieValue(rotated, "fl_refresh");
    expect(newRefresh).toBeTruthy();
    expect(newRefresh).not.toBe(oldRefresh);

    const accessAfterRotate = cookieValue(rotated, "fl_access");
    expect(accessAfterRotate).toBeTruthy();

    // Replaying the OLD token must fail and revoke the whole family.
    const replay = await newAgent()
      .post("/api/auth/refresh")
      .set("Cookie", `fl_refresh=${encodeURIComponent(oldRefresh!)}`);
    expect(replay.status).toBe(401);
    expect(replay.body.code).toBe("SESSION_EXPIRED");

    // ...which also kills the token that was legitimately issued.
    const afterReplay = await newAgent()
      .post("/api/auth/refresh")
      .set("Cookie", `fl_refresh=${encodeURIComponent(newRefresh!)}`);
    expect(afterReplay.status).toBe(401);
  });

  it("logout revokes the refresh token", async () => {
    const agent = newAgent();
    const signup = await signupAgent(agent);
    const refresh = cookieValue(signup.response, "fl_refresh");

    const logout = await agent.post("/api/auth/logout");
    expect(logout.status).toBe(200);

    const refreshAfterLogout = await newAgent()
      .post("/api/auth/refresh")
      .set("Cookie", `fl_refresh=${encodeURIComponent(refresh!)}`);
    expect(refreshAfterLogout.status).toBe(401);
  });
});

describe("access control on protected routes", () => {
  it("returns 401 with TOKEN_EXPIRED for an expired access token", async () => {
    const jwt = (await import("jsonwebtoken")).default;
    const expired = jwt.sign(
      { userId: 1, typ: "access" },
      process.env.JWT_SECRET!,
      { expiresIn: -1 },
    );

    const response = await newAgent()
      .get("/api/decks")
      .set("Authorization", `Bearer ${expired}`);

    expect(response.status).toBe(401);
    expect(response.body.code).toBe("TOKEN_EXPIRED");
  });
});

describe("M1 auth lifecycle (email verify, password reset, security)", () => {
  it("verifies email once from signup outbox and rejects token replay", async () => {
    const agent = newAgent();
    const { response } = await signupAgent(agent);
    expect(response.status).toBe(201);
    expect(response.body.user.emailVerified).toBe(false);

    // Wait one microtask tick for fire-and-forget outbox write.
    await new Promise((r) => setTimeout(r, 20));
    const outbox = getTestEmailOutbox();
    expect(outbox).toHaveLength(1);
    const token = extractTokenFromActionUrl(outbox[0].actionUrl);
    expect(token.length).toBeGreaterThanOrEqual(20);

    const verify = await newAgent()
      .post("/api/auth/verify-email")
      .send({ token });
    expect(verify.status).toBe(200);

    const profile = await agent.get("/api/auth/profile");
    expect(profile.status).toBe(200);
    expect(profile.body.user.emailVerified).toBe(true);

    const replay = await newAgent()
      .post("/api/auth/verify-email")
      .send({ token });
    expect(replay.status).toBe(400);
    expect(replay.body.code).toBe("INVALID_OR_EXPIRED_TOKEN");
  });

  it("handles forgot-password without leaking accounts, resets password, and revokes refresh tokens", async () => {
    const agent = newAgent();
    const { email, password } = await signupAgent(agent);
    clearTestEmailOutbox();

    const unknownRes = await newAgent()
      .post("/api/auth/forgot-password")
      .send({ email: "nonexistent@example.com" });
    expect(unknownRes.status).toBe(200);
    expect(getTestEmailOutbox()).toHaveLength(0);

    const knownRes = await newAgent()
      .post("/api/auth/forgot-password")
      .send({ email });
    expect(knownRes.status).toBe(200);

    const outbox = getTestEmailOutbox();
    expect(outbox).toHaveLength(1);
    const resetToken = extractTokenFromActionUrl(outbox[0].actionUrl);
    expect(resetToken.length).toBeGreaterThanOrEqual(20);

    const nextPassword = "NewStrongPassword!1";
    const resetRes = await newAgent()
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password: nextPassword });
    expect(resetRes.status).toBe(200);

    // Old session refresh token must be revoked.
    const oldRefresh = await agent.post("/api/auth/refresh");
    expect(oldRefresh.status).toBe(401);

    // Reset token cannot be reused.
    const replay = await newAgent()
      .post("/api/auth/reset-password")
      .send({ token: resetToken, password: "AnotherPassword!2" });
    expect(replay.status).toBe(400);
    expect(replay.body.code).toBe("INVALID_OR_EXPIRED_TOKEN");

    // Old password fails, new password succeeds.
    const oldPassSignin = await newAgent()
      .post("/api/auth/signin")
      .send({ email, password });
    expect(oldPassSignin.status).toBe(401);

    const newPassSignin = await newAgent()
      .post("/api/auth/signin")
      .send({ email, password: nextPassword });
    expect(newPassSignin.status).toBe(200);
  });

  it("validates change-password and revokes other devices while keeping caller signed in", async () => {
    const deviceA = newAgent();
    const { email, password } = await signupAgent(deviceA);

    const deviceB = newAgent();
    const signinB = await deviceB
      .post("/api/auth/signin")
      .send({ email, password });
    expect(signinB.status).toBe(200);

    const badChange = await deviceA
      .post("/api/auth/change-password")
      .send({ currentPassword: "WrongPassword123", newPassword: "UpdatedPass!1" });
    expect(badChange.status).toBe(400);
    expect(badChange.body.code).toBe("CURRENT_PASSWORD_INVALID");

    const goodChange = await deviceA
      .post("/api/auth/change-password")
      .send({ currentPassword: password, newPassword: "UpdatedPass!1" });
    expect(goodChange.status).toBe(200);

    // Caller (deviceA) received a fresh valid session.
    const profileA = await deviceA.get("/api/auth/profile");
    expect(profileA.status).toBe(200);

    // Other device's refresh token must be revoked.
    const refreshB = await deviceB.post("/api/auth/refresh");
    expect(refreshB.status).toBe(401);
  });

  it("revokes all sessions on POST /api/auth/revoke-all-sessions", async () => {
    const agent = newAgent();
    const { response } = await signupAgent(agent);
    const refreshCookie = cookieValue(response, "fl_refresh");

    const revokeRes = await agent.post("/api/auth/revoke-all-sessions");
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await newAgent()
      .post("/api/auth/refresh")
      .set("Cookie", `fl_refresh=${encodeURIComponent(refreshCookie!)}`);
    expect(afterRevoke.status).toBe(401);
  });
});
