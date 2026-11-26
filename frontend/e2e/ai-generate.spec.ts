import { expect, test } from "@playwright/test";

/**
 * AI card generation on the deck detail page.
 *
 * Skipped unless OPENROUTER_API_KEY is set, because it calls the real AI
 * backend and can be slow / costly.
 */
const aiTest = process.env.OPENROUTER_API_KEY ? test : test.skip;

aiTest("generate flashcards with AI on a deck", async ({ page }) => {
  const stamp = Date.now();
  const email = `e2e_ai_${stamp}@example.com`;

  // ── Sign up ───────────────────────────────────────────────────────────────
  await page.goto("/register");
  await page.fill("#name", `E2E AI ${stamp}`);
  await page.fill("#email", email);
  await page.fill("#password", "Sup3rSecret!");
  await page.locator("#terms").click();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("/", { timeout: 30_000 });

  // ── Create a deck ─────────────────────────────────────────────────────────
  await page.getByRole("link", { name: "Add new" }).click();
  await page.waitForURL(/\/decks\/new$/);

  await page.fill("#name", `AI Deck ${stamp}`);
  await page.fill("#topic", "AI generated");
  await page.getByRole("button", { name: "Create Deck" }).click();
  await page.waitForURL("/", { timeout: 30_000 });

  await page.getByRole("link", { name: new RegExp(`AI Deck ${stamp}`) }).click();
  await page.waitForURL(/\/decks\/\d+$/);

  // ── Generate with AI ──────────────────────────────────────────────────────
  await page.getByRole("button", { name: /Generate with AI/ }).click();

  // Fill the topic, then generate.
  // The textarea has no id; target by placeholder.
  await page
    .getByPlaceholder(/React hooks and their use cases/)
    .fill("JavaScript array methods");

  await page.getByRole("button", { name: /Generate \d+ Flashcards?/ }).click();

  // Card count should rise above 0 after AI generation.
  await expect(page.getByText("No flashcards yet")).toBeHidden({
    timeout: 60_000,
  });
  await expect(page.getByText(/Flashcards \(\d+\)/)).toBeVisible({
    timeout: 60_000,
  });
});
