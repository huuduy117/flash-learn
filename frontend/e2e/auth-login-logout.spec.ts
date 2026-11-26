import { expect, test } from "@playwright/test";

/**
 * Auth: login → dashboard → logout → login redirect guard.
 *
 * Each run uses a unique email so it is repeatable against a shared DB.
 */
test("login, logout, and redirect to login when unauthenticated", async ({
  page,
}) => {
  const stamp = Date.now();
  const email = `e2e_login_${stamp}@example.com`;
  const password = "Sup3rSecret!";

  // ── Sign up first (so the account exists) ─────────────────────────────────
  await page.goto("/register");
  await page.fill("#name", `E2E Login ${stamp}`);
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.locator("#terms").click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await expect(
    page.getByRole("heading", { name: new RegExp(`E2E Login ${stamp}`) }),
  ).toBeVisible();

  // ── Logout ────────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: /Log out/ }).click();
  await expect(page).toHaveURL(/\/login(\?.*)?$/);

  // ── Login again ───────────────────────────────────────────────────────────
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.getByRole("button", { name: /Sign in/ }).click();
  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await expect(
    page.getByRole("heading", { name: new RegExp(`E2E Login ${stamp}`) }),
  ).toBeVisible();

  // ── Direct access to a protected route while logged out ───────────────────
  await page.getByRole("button", { name: /Log out/ }).click();
  await expect(page).toHaveURL(/\/login(\?.*)?$/);

  await page.goto("/decks/new");
  await expect(page).toHaveURL(/\/login(\?.*)?$/);
});
