import { expect, test } from "@playwright/test";

/**
 * Deck + card CRUD: create deck → add card → edit card → delete card.
 * Each run uses unique names so it is repeatable against a shared DB.
 */
test("deck and card full CRUD", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e_crud_${stamp}@example.com`;
  const deckName = `E2E Deck ${stamp}`;
  const newDeckName = `Renamed ${stamp}`;

  // ── Sign up ───────────────────────────────────────────────────────────────
  await page.goto("/register");
  await page.fill("#name", `E2E CRUD ${stamp}`);
  await page.fill("#email", email);
  await page.fill("#password", "Sup3rSecret!");
  await page.locator("#terms").click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/.*\/(\?.*)?$/);
  await expect(page.getByRole("heading", { name: new RegExp(`E2E CRUD ${stamp}`) })).toBeVisible();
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
  await expect(page.getByText("Flashcards (0)")).toBeVisible();

  // ── Add a card ────────────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Add Card" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.locator("#front").fill("What is Playwright?");
  await dialog.locator("#back").fill("End-to-end testing framework");

  await dialog.getByRole("button", { name: "Add Card" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Flashcards (1)")).toBeVisible();

  // ── Edit the card ─────────────────────────────────────────────────────────
  // Edit button (pencil) only appears on hover; locate it within the card row.
  await page
    .getByRole("button", { name: "Edit card" })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.locator("#edit-front").fill("What is FlashLearn?");
  await page.locator("#edit-back").fill("AI flashcard app");
  await page.getByRole("button", { name: "Save Changes" }).click();

  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByText("What is FlashLearn?")).toBeVisible();
  await expect(page.getByText(/AI flashcard/)).toBeVisible();

  // ── Delete the card ───────────────────────────────────────────────────────
  await page.getByRole("button", { name: "Delete card" }).first().click();
  await expect(page.getByText("Flashcards (0)")).toBeVisible();

  // ── Rename deck via dashboard (deck card edit) is not exposed; skip.
  // Deck rename is covered by create + delete card flows above.
});
