import { expect, test } from "@playwright/test";

/**
 * Full happy path required by the hardening checklist:
 *   signup -> create deck -> add card -> study the card -> completion screen.
 *
 * Each run uses a unique email, so the test is repeatable against a shared DB.
 */
test("signup, create a deck, add a card and study it", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e_${stamp}@example.com`;
  const name = `E2E Learner ${stamp}`;
  const deckName = `E2E Deck ${stamp}`;

  // ── Signup ────────────────────────────────────────────────────────────────
  await page.goto("/register");

  await page.fill("#name", name);
  await page.fill("#email", email);
  await page.fill("#password", "Sup3rSecret!");

  // Radix checkbox: it is a button with role="checkbox" and id="terms".
  await page.locator("#terms").click();

  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await expect(
    page.getByRole("heading", { name: new RegExp(`Welcome back, ${name}`) }),
  ).toBeVisible();

  // Cookies were set by the API as httpOnly; JavaScript must not see them.
  const cookies = await page.context().cookies();
  const accessCookie = cookies.find((cookie) => cookie.name === "fl_access");
  const refreshCookie = cookies.find((cookie) => cookie.name === "fl_refresh");
  expect(accessCookie?.httpOnly).toBe(true);
  expect(refreshCookie?.httpOnly).toBe(true);

  // ── Create deck ───────────────────────────────────────────────────────────
  await page.getByRole("link", { name: "Add new" }).click();
  await expect(page).toHaveURL(/\/decks\/new$/);

  await page.fill("#name", deckName);
  await page.fill("#topic", "E2E testing");
  await page.getByRole("button", { name: "Create Deck" }).click();

  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await page.getByRole("link", { name: new RegExp(deckName) }).click();

  await expect(page).toHaveURL(/\/decks\/\d+$/);
  await expect(page.getByRole("heading", { name: deckName })).toBeVisible();

  // ── Add a card ────────────────────────────────────────────────────────────
  // Two triggers exist when the deck is empty (toolbar + empty state).
  await page.getByRole("button", { name: "Add Card" }).first().click();

  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.locator("#front").fill("What does SM-2 stand for?");
  await dialog
    .locator("#back")
    .fill("SuperMemo 2, a spaced repetition scheduling algorithm");

  await dialog.getByRole("button", { name: "Add Card" }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText("Flashcards (1)")).toBeVisible();

  // ── Study ─────────────────────────────────────────────────────────────────
  await page.getByRole("link", { name: "Study Now" }).click();
  await expect(page).toHaveURL(/\/study\/\d+$/);

  await expect(page.getByText("Card 1 of 1")).toBeVisible();

  // Flip the card, then grade it.
  await page.getByRole("button", { name: /Question/ }).click();
  await expect(page.getByText("Click to see question")).toBeVisible();

  await page.getByRole("button", { name: "Easy" }).click();

  await expect(page.getByText("Session Complete!")).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("button", { name: /Study Again/ }),
  ).toBeVisible();
});
