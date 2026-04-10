# Flashcard App — Bug Fix Implementation Plan

## Background

After a full read-through of the codebase, I have identified the root cause of each of the four issues. Below is the analysis and the exact changes needed.

---

## Issue Analysis & Root Causes

### Issue 1 — Quote Uses Mock Data
**Root cause:** `app/page.tsx` defines a hardcoded `QUOTES` array and picks a random one locally. The `UserProfileCard` just displays whatever string is passed via the `quote` prop and the stats (`streak`, `totalCards`, `studiedToday`) are all hardcoded to `0`. There is no API call for this data. The `getUserById` query in the backend also doesn't return `streak`.

### Issue 2 — `study_sessions` Never Saved
**Root cause (critical):** The `study/[id]/page.tsx` frontend has no `POST /api/sessions` call at all — neither when study starts nor when `isComplete` becomes `true`. The backend has **no session controller, no session routes, and no session queries**. The schema has a `study_sessions` table but it is never written to.

### Issue 3 — Streak Not Working
**Root cause:** 
- The `users` table has a `streak` (INT) column but **no `last_study_date`** column — so there's no way to determine if days were consecutive.
- The backend never updates `streak` or `last_study_date` anywhere.
- The frontend hardcodes `streak: 0` on the dashboard and `StreakCalendar` always receives `buildStreakDays(0)`.
- The `getUserById` query omits `streak` from its SELECT.

### Issue 4 — AI Always Returns 5 Cards
**Root cause:** 
- The frontend `ai-input-box.tsx` (the component that calls AI) likely does not send `count` correctly.
- The backend `ai.controller.ts` falls back to `5` when `count` is `NaN` — but more critically, the **prompt** says `Create ${count} flashcards` but the AI model does not have a `max_tokens` or strict constraint so it may return 5 by default.
- Additionally, the `parseAIResponse` function does not slice the result to `cardCount`, so even if the AI returns 5 when 8 were requested, nothing corrects this.

---

## Proposed Changes

### A — Database Schema

#### [MODIFY] [schema.sql](file:///c:/Users/nguynduy/Desktop/project%20X/backend/db/schema.sql)
- Add `last_study_date DATE NULL` column to `users` table.

> [!IMPORTANT]
> You will need to run `ALTER TABLE users ADD COLUMN last_study_date DATE NULL;` on your existing MySQL database since the schema already exists.

---

### B — Backend: DB Queries

#### [MODIFY] [queries.ts](file:///c:/Users/nguynduy/Desktop/project%20X/backend/db/queries.ts)
- Fix `getUserById` to also SELECT `streak` and `last_study_date`.
- Add `updateUserStreak(userId, streak, lastStudyDate)` query.
- Add `createStudySession(userId, deckId, correctAnswers, totalCards)` query.
- Add `getStudyStats(userId)` query — returns `{ streak, totalCards, studiedToday, lastStudyDate, studySessions }`.

---

### C — Backend: Session Controller + Routes (NEW)

#### [NEW] `backend/controllers/session.controller.ts`
- `POST /api/sessions` → creates a study session + updates streak.
- `GET /api/sessions/stats` → returns `{ streak, totalCards, studiedToday, studySessions[] }`.

Streak logic:
```
today = current date (UTC date stripped to day)
if last_study_date == today → no change (already studied today)
else if last_study_date == yesterday → streak += 1
else → streak = 1 (reset)
last_study_date = today
```

#### [NEW] `backend/routes/session.routes.ts`
- Mount POST and GET endpoints with `authMiddleware`.

#### [MODIFY] [app.ts](file:///c:/Users/nguynduy/Desktop/project%20X/backend/src/app.ts)
- Register `sessionRoutes` at `/api/sessions`.

---

### D — Backend: Auth Controller

#### [MODIFY] [auth.controller.ts](file:///c:/Users/nguynduy/Desktop/project%20X/backend/controllers/auth.controller.ts)
- `getProfile` should return `streak` field from the user row.

---

### E — Backend: AI Controller (Fix count)

#### [MODIFY] [ai.controller.ts](file:///c:/Users/nguynduy/Desktop/project%20X/backend/controllers/ai.controller.ts)
- Strengthen the prompt to instruct the AI to return **exactly N items** and no more.
- After `parseAIResponse`, slice result to `cardCount` to enforce the limit: `generatedCards.slice(0, cardCount)`.
- Add `max_tokens` to the OpenRouter request body (e.g. `cardCount * 150`).

---

### F — Frontend: New Session Service

#### [NEW] `frontend/services/session.service.ts`
- `createSession(deckId, correctAnswers, totalCards)` → POST `/api/sessions`.
- `getStats()` → GET `/api/sessions/stats` returns `{ streak, totalCards, studiedToday }`.

---

### G — Frontend: Study Session Page (Save session on complete)

#### [MODIFY] [study/[id]/page.tsx](file:///c:/Users/nguynduy/Desktop/project%20X/frontend/app/study/%5Bid%5D/page.tsx)
- When `isComplete` becomes `true` inside `handleNext`, call `sessionService.createSession(deckId, correctCount, initialCards.length)`.
- Handle errors gracefully (don't break the completion screen).

---

### H — Frontend: Dashboard (Real data for streak + quote)

#### [MODIFY] [app/page.tsx](file:///c:/Users/nguynduy/Desktop/project%20X/frontend/app/page.tsx)
- Remove hardcoded `QUOTES` array.
- Add state for `stats` (`streak`, `totalCards`, `studiedToday`).
- Fetch stats from `sessionService.getStats()` on mount.
- Pass real `streak` to `buildStreakDays()` and `UserProfileCard`.
- Pass real `totalCards` and `studiedToday` to `UserProfileCard`.
- For the quote: fetch a random quote from `https://zenquotes.io/api/random` (free, no key needed) or keep a **small local pool** that rotates daily by date seed (simpler, no external dep).

> [!NOTE]
> I'll use a **date-seeded local quote** approach — no external API needed, it changes daily and is deterministic. This keeps the app offline-friendly.

---

### I — Frontend: Study Page (Real streak + stats)

#### [MODIFY] [study/page.tsx](file:///c:/Users/nguynduy/Desktop/project%20X/frontend/app/study/page.tsx)
- Replace hardcoded `0` for "Studied today" and "Day streak" with real data from `sessionService.getStats()`.

---

### J — Frontend: AI Input Box (Verify count sent)

#### [MODIFY] [ai-input-box.tsx](file:///c:/Users/nguynduy/Desktop/project X\frontend\components\ai-input-box.tsx)
- Verify that `count` is passed as a number in the request payload.
- Add a number input (1–15) to let user pick how many cards to generate.

---

## SQL Migration Required

```sql
ALTER TABLE users ADD COLUMN last_study_date DATE NULL;
```

Run this manually against your `flashcard_app` database.

---

## Verification Plan

### Automated / Manual Tests
1. **Study session saving**: Complete a deck study session → check MySQL `study_sessions` table for new row.
2. **Streak**: Study on day 1 → check `users.streak = 1`. Come back next day → check `streak = 2`. Skip a day → check `streak = 1`.
3. **AI card count**: Generate 8 cards → verify exactly 8 are returned and saved.
4. **Quote**: Reload dashboard on same day → same quote. Different day → different quote.
5. **Dashboard stats**: `totalCards`, `studiedToday`, `streak` show real values from DB.

---

## Open Questions

> [!IMPORTANT]
> **Quote source**: I'll use a date-seeded local pool (no external API). If you prefer to fetch from a real API (e.g. ZenQuotes), let me know and I'll wire that up instead.

> [!IMPORTANT]
> **AI input box**: Does the current UI have a number field for card count, or should I add one? I'll add a simple stepper input (1–15).
