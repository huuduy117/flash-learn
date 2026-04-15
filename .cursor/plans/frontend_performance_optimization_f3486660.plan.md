---
name: Frontend Performance Optimization
overview: Improve perceived and actual frontend performance by reducing duplicate API requests, adding shared client caching, minimizing expensive rerenders, and loading non-critical UI lazily. Scope is code-only changes in the Next.js App Router frontend with no infrastructure/config changes.
todos:
  - id: setup-query-cache
    content: Add TanStack Query provider, query client, and shared query keys for decks/stats/deck/cards.
    status: pending
  - id: migrate-page-fetching
    content: Replace page-level useEffect fetching with shared query hooks and progressive loading boundaries.
    status: pending
  - id: optimize-study-flow
    content: Make study review actions optimistic/non-blocking and sync cache updates for session/deck/card data.
    status: pending
  - id: reduce-rerenders
    content: Memoize list items, stabilize callbacks, and optimize expensive render computations.
    status: pending
  - id: add-loading-and-splitting
    content: Add route loading skeletons and dynamic imports for non-critical deck-detail components.
    status: pending
  - id: cleanup-api-client-auth
    content: Reduce api-client overhead and remove unnecessary refresh/reload patterns in auth navigation.
    status: pending
isProject: false
---

# Next.js Frontend Performance Plan

## Bottlenecks Identified

- Repeated API calls for the same resources across routes (`/api/decks`, `/api/sessions/stats`, `/api/decks/:id`, `/api/cards/deck/:id`) without shared cache reuse.
- Client-only page-level fetching with full-page loading gates, which delays useful paint and causes UI jank on navigation.
- Unnecessary rerenders in large mapped lists due to inline callbacks and non-memoized item components.
- Render-time expensive computation (`Intl.DateTimeFormat` in each card render; repeated `some()` checks in calendar cells).
- No route/component code splitting (`dynamic()`) for heavy interaction-only UI.

## Implementation Plan (No execution yet)

### 1) API Optimization (shared caching + de-duplication)

- Add TanStack Query client/provider and shared query keys for:
  - `decks`
  - `stats`
  - `deckById`
  - `cardsByDeck`
- Replace duplicated `useEffect` fetches with shared `useQuery` hooks in pages currently re-fetching the same data.
- Use `staleTime` + `gcTime` and `keepPreviousData` where appropriate to prevent unnecessary spinner flicker and duplicate network calls.
- In mutation flows (create/update/delete/review), use `setQueryData` and targeted `invalidateQueries` instead of full page reload behavior.

Files to change:

- [`frontend/package.json`](frontend/package.json) (add `@tanstack/react-query`)
- [`frontend/app/layout.tsx`](frontend/app/layout.tsx) (wrap app with provider)
- [`frontend/lib/query-client.ts`](frontend/lib/query-client.ts) (new singleton query client)
- [`frontend/lib/query-keys.ts`](frontend/lib/query-keys.ts) (new query key factory)
- [`frontend/hooks/use-decks.ts`](frontend/hooks/use-decks.ts)
- [`frontend/hooks/use-cards.ts`](frontend/hooks/use-cards.ts)
- [`frontend/hooks/use-study-stats.ts`](frontend/hooks/use-study-stats.ts) (new)
- [`frontend/hooks/use-deck.ts`](frontend/hooks/use-deck.ts) (new)

Expected impact:

- 30-60% fewer duplicate API requests on common navigation flows.
- Faster repeat navigation due to warm cache and fewer blocking fetches.

### 2) Data Fetching Strategy (critical data + progressive UI)

- Migrate page data dependencies to shared query hooks.
- Split data boundaries so slow secondary data does not block primary content (e.g., show deck list immediately while stats widget can still load/skeleton).
- Keep study interactions responsive by making `reviewCard` optimistic/non-blocking in UI flow (do not await before advancing card).

Files to change:

- [`frontend/app/page.tsx`](frontend/app/page.tsx)
- [`frontend/app/decks/page.tsx`](frontend/app/decks/page.tsx)
- [`frontend/app/study/page.tsx`](frontend/app/study/page.tsx)
- [`frontend/app/decks/[id]/page.tsx`](frontend/app/decks/[id]/page.tsx)
- [`frontend/app/study/[id]/page.tsx`](frontend/app/study/[id]/page.tsx)

Expected impact:

- Faster time-to-interactive on route changes.
- Reduced “UI stalls” in study mode when scoring cards.

### 3) UI Optimization (loading states + layout stability)

- Add route-level skeleton loading files to avoid abrupt full-page swaps and reduce perceived lag.
- Keep card/list container dimensions stable during loading to reduce layout shift.

Files to change/add:

- [`frontend/app/loading.tsx`](frontend/app/loading.tsx) (new)
- [`frontend/app/decks/loading.tsx`](frontend/app/decks/loading.tsx) (new)
- [`frontend/app/study/loading.tsx`](frontend/app/study/loading.tsx) (new)
- [`frontend/app/decks/[id]/loading.tsx`](frontend/app/decks/[id]/loading.tsx) (new)
- [`frontend/app/study/[id]/loading.tsx`](frontend/app/study/[id]/loading.tsx) (new)

Expected impact:

- Smoother transitions and lower perceived latency.
- Less visual jumping during data fetch.

### 4) Reduce Re-renders (memoization + stable callbacks)

- Memoize heavy/repeated item components and stabilize callbacks passed into mapped children.
- Move expensive formatter creation out of render path.
- Memoize derived lists and expensive computed structures.

Files to change:

- [`frontend/components/deck-card.tsx`](frontend/components/deck-card.tsx) (`React.memo`, hoisted date formatter)
- [`frontend/components/flashcard-item.tsx`](frontend/components/flashcard-item.tsx) (`React.memo`)
- [`frontend/components/streak-calendar.tsx`](frontend/components/streak-calendar.tsx) (`useMemo` + `Set`-based lookup)
- [`frontend/app/page.tsx`](frontend/app/page.tsx) (`useMemo` for streak data, stable handlers)
- [`frontend/app/decks/page.tsx`](frontend/app/decks/page.tsx) (`useMemo` filtered decks, stable callbacks)
- [`frontend/context/auth-context.tsx`](frontend/context/auth-context.tsx) (memoized context value/functions)

Expected impact:

- Noticeably smoother typing and interactions on deck-heavy pages.
- Lower CPU/render work during state changes.

### 5) Code Splitting (dynamic import for non-critical components)

- Lazily load interaction-only components and dialogs that are not needed at first paint.
- Use loading fallbacks/skeleton where needed.

Files to change:

- [`frontend/app/decks/[id]/page.tsx`](frontend/app/decks/[id]/page.tsx)
  - `dynamic(() => import("@/components/ai-input-box"))`
  - `dynamic(() => import("@/components/add-card-dialog"))`
  - `dynamic(() => import("@/components/edit-card-dialog"))`
- Optional phase-2 lazy imports (if initial bundle still heavy):
  - [`frontend/app/page.tsx`](frontend/app/page.tsx) for non-critical sidebar widgets.

Expected impact:

- Smaller initial JS payload on deck detail path.
- Faster first render and improved responsiveness on low-end devices.

### 6) API Client Optimization (reuse + less overhead)

- Keep existing singleton client but reduce unnecessary runtime overhead:
  - Remove noisy production logs.
  - Avoid hard `window.location.href` redirect in interceptor; prefer controlled auth-state path.
  - Optionally cache token in-memory after auth updates to avoid repeated `localStorage` reads per request.

Files to change:

- [`frontend/lib/api-client.ts`](frontend/lib/api-client.ts)
- [`frontend/services/auth.service.ts`](frontend/services/auth.service.ts) (if in-memory token helper is added)
- [`frontend/app/login/page.tsx`](frontend/app/login/page.tsx) (drop unnecessary refresh cycle)
- [`frontend/app/register/page.tsx`](frontend/app/register/page.tsx) (drop unnecessary refresh cycle)

Expected impact:

- Lower request overhead and less forced reload behavior.
- Cleaner, more predictable auth transition performance.

## Rollout Order

1. Query client + hooks + page data migration (highest API impact)
2. Study mode non-blocking interaction updates
3. Memoization/rerender fixes in list-heavy components
4. Route/component skeleton loading
5. Dynamic imports for deck-detail non-critical UI
6. API client/auth flow cleanup

## Validation Metrics (during implementation)

- Browser network panel: request count for `/api/decks` and `/api/sessions/stats` across dashboard/decks/study navigation.
- React Profiler: commit duration and rerender counts for `DeckCard`, `FlashcardItem`, `StreakCalendar`.
- Lighthouse/Next performance checks: reduced JS on deck detail route and improved interaction responsiveness.
