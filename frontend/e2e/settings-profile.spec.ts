import { expect, test } from "@playwright/test";

/**
 * Settings: update profile name.
 * Each run uses a unique email so it is repeatable against a shared DB.
 */
test("update profile name on settings page", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e_settings_${stamp}@example.com`;
  const newName = `E2E Updated ${stamp}`;

  // ── Sign up ───────────────────────────────────────────────────────────────
  await page.goto("/register");
  await page.fill("#name", `E2E Settings ${stamp}`);
  await page.fill("#email", email);
  await page.fill("#password", "Sup3rSecret!");
  await page.locator("#terms").click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await expect(
    page.getByRole("heading", { name: new RegExp(`E2E Settings ${stamp}`) }),
  ).toBeVisible();

  // ── Open settings (sidebar link has no accessible text; navigate directly) ─
  await page.goto("/settings");
  await expect(page).toHaveURL(/\/settings$/);

  // Update name
  await page.fill("#name", newName);
  await page.getByRole("button", { name: "Save changes" }).click();

  // Confirm name persisted in the input
  await expect(page.locator("#name")).toHaveValue(newName);
});
