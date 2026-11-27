# FlashLearn

Nền tảng học **ngôn ngữ** & **kiến thức** bằng phương pháp Active Recall, Spaced Repetition (SM-2 4 mức) và AI Learning Copilot.

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + TanStack Query v5 + Tailwind CSS v4 / shadcn — cổng mặc định **3001** (CORS hỗ trợ cả **3000** & **3001** khi dev)
- **Backend:** Express 5 + TypeScript + Helmet — cổng **5000**
- **Database:** PostgreSQL (Supabase host qua pooler hoặc Postgres local)
- **AI:** OpenRouter (chuỗi model miễn phí có fallback tự động + JSON parser an toàn)
- **Auth & Security:** JWT ngắn hạn + refresh token xoay vòng trong **httpOnly cookie**, xác thực email, quên/đặt lại mật khẩu, Google OAuth (PKCE), Helmet, CSRF `originGuard`

> Repo gồm 2 project triển khai độc lập (`backend/` → Render, `frontend/` → Vercel).
> Vì vậy `shared/schemas.ts` là nguồn duy nhất cho Zod schema; dùng `npm run sync:shared` để đồng bộ sang FE/BE và kiểm tra bằng `npm run check:shared`.
> Lộ trình thương mại hóa (M1–M5) xem tại [docs/COMMERCIAL_ROADMAP.md](docs/COMMERCIAL_ROADMAP.md).

---

## Tính năng hiện có (Phase 0 – Phase 3 & Milestone 1)

- **Dual-track Decks:** Phân loại `language` (IPA, từ loại, ví dụ song ngữ, Web Speech TTS `1x`/`0.75x`) và `knowledge` (Markdown, code block, công thức toán LaTeX, cloze).
- **Active Recall Engine:** 4 chế độ học (`Flashcard` lật thẻ + đảo mặt, `Quiz` trắc nghiệm 4 đáp án, `Typing` + `Dictation`, `Cloze` điền khuyết `{{c1::...}}`), chế độ **Cram** (`Due / Cram All / Hard`) và hàng đợi ôn gộp hàng ngày (`/study/today`).
- **SRS SM-2 4 mức:** `again` / `hard` / `good` / `easy` với bảng `review_logs`, `lapses`, `state` (`new`, `learning`, `review`, `relearning`).
- **AI Learning Copilot (Phase 3):**
  - **AI Studio đa nguồn:** Sinh thẻ từ chủ đề, đoạn văn/ghi chú, hoặc upload file `.txt` / `.md` / `.pdf` → **Preview & chỉnh sửa từng thẻ** trước khi lưu hàng loạt.
  - **On-Card AI Assistant:** Giải thích trực tiếp trên thẻ khi đang học (`ELI5`, `Examples`, `Compare`, `Mnemonic`).
  - **AI Practice Coach & Roleplay (`/decks/[id]/coach`):** Luyện đặt câu, kiểm tra hiểu sâu kiểu Feynman và hội thoại Roleplay kèm nút lưu thẻ 1 chạm.
  - **AI Learning Paths (`/paths`):** Lập lộ trình học theo mục tiêu và tạo toàn bộ bộ thẻ + thẻ mẫu chỉ bằng 1 click.
- **Auth Lifecycle & Production Hardening (Milestone 1):**
  - Đăng ký có gửi email xác thực (`/verify-email`), banner nhắc xác thực trên Library & Settings, gửi lại email xác thực.
  - Quên & đặt lại mật khẩu một lần (`/forgot-password`, `/reset-password`) qua Resend (hoặc in link ra log ở local dev).
  - Đổi / đặt mật khẩu và đăng xuất khỏi tất cả thiết bị (`/settings`), hỗ trợ Google OAuth 2.0 PKCE.
  - `helmet` security headers, `/api/health` kiểm tra kết nối DB (`200`/`503`) trước rate limiter.
- **Milestone 3 (Activation, Retention & Analytics):**
  - Onboarding 3 bước (`/onboarding`) chọn track/mục tiêu/Daily Goal và tạo ngay bộ thẻ khởi đầu 10 thẻ (curated hoặc AI).
  - **Import / Export đa định dạng:** CSV, TSV (auto-detect delimiter + mapping cột), Quizlet paste, JSON backup, và Anki `.apkg` (đọc trực tiếp bằng `node:sqlite`), xuất CSV/JSON theo deck hoặc toàn bộ tài khoản.
  - **Learning Analytics (`/analytics`):** tỷ lệ nhớ 7/30 ngày, biểu đồ Recharts 30 ngày & dự báo 14 ngày tới, phân bổ trạng thái thẻ, heatmap 365 ngày, Daily Goal + Streak Freeze, và email nhắc ôn bài (`POST /api/cron/reminders` bảo vệ bởi `CRON_SECRET`).

---

## 1. Yêu cầu môi trường

- Node.js ≥ 20
- npm ≥ 10
- PostgreSQL (khuyến nghị Supabase qua **pooler**, hoặc Postgres local)

---

## 2. Cài đặt

```bash
# từ thư mục root
npm run install:all
# tương đương:
#   npm --prefix backend install
#   npm --prefix frontend install
```

Lưu ý: `backend/package.json` có `postinstall` chạy `tsc`.

---

## 3. Cấu hình biến môi trường

```bash
cp backend/.env.example backend/.env
```

Các biến quan trọng trong `backend/.env`:

| Biến | Ý nghĩa |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối Postgres (Supabase **pooler**, xem bên dưới) |
| `JWT_SECRET` | Chuỗi random ≥ 16 ký tự, sinh bằng `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ACCESS_TOKEN_TTL` | Tuổi access token, mặc định `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | Tuổi refresh token, mặc định `30` |
| `COOKIE_SAMESITE` | `lax` khi dev (local), `none` khi production cross-site |
| `COOKIE_SECURE` | `false` khi dev http, `true` khi production https |
| `CORS_ORIGINS` | Danh sách origin frontend (mặc định dev cho phép cả `localhost:3001` và `localhost:3000`) |
| `APP_URL` | URL frontend dùng cho link trong email & redirect OAuth (vd: `http://localhost:3001` hoặc `:3000`) |
| `API_PUBLIC_URL` | URL public của backend (mặc định `http://localhost:5000`) |
| `OPENROUTER_API_KEY` | Key gọi OpenRouter API cho AI Studio, Coach, Paths |
| `RESEND_API_KEY` / `EMAIL_FROM` | *(Tuỳ chọn)* Gửi email thật qua Resend; bỏ trống ở local sẽ in link ra console |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_CALLBACK_URL` | *(Tuỳ chọn)* Bật nút **Continue with Google** |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | *(Tuỳ chọn)* Upload avatar & ảnh thẻ lên Supabase Storage |
| `TEST_DATABASE_URL` | Database riêng cho integration test (bị xoá & migrate lại mỗi lần chạy) |

Frontend cần `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### Supabase: dùng host pooler, không dùng host direct

Host `db.<project-ref>.supabase.co` chỉ có IPv6 và thường lỗi `getaddrinfo ENOTFOUND` trên một số mạng. Luôn dùng pooler host (cổng `5432`):

```env
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-1-ap-southeast-2.pooler.supabase.com:5432/postgres
```

Nếu chạy Postgres local thì `DATABASE_URL=postgresql://postgres:password@localhost:5432/flashcard_app`.

---

## 4. Migrations

```bash
npm run db:migrate          # = npm --prefix backend run migrate
npm run db:migrate -- down  # rollback 1 bước
```

Migrations nằm ở `backend/migrations/` (`node-pg-migrate` ESM):

- `1792593171335_initial-schema` — bảng `users`, `decks`, `cards`, `study_sessions`
- `1794740000000_auth-hardening-and-interval-days` — bảng `refresh_tokens` + cột `cards.interval_days`
- `1794750000000_backfill-interval-days` — backfill `interval_days` cho card cũ
- `1795000000000_phase0-srs-and-review-logs` — 4-level SM-2 (`lapses`, `state`, `last_reviewed_at`) + bảng `review_logs`
- `1796000000000_phase1-dual-track-and-rich-cards` — `deck_type`, ngôn ngữ/level/tags + `card_type`, `hint`, `explanation`, `metadata`
- `1797000000000_phase3-learning-paths-and-ai-logs` — bảng `learning_paths` và `ai_usage_logs`
- `1798000000000_m1-auth-lifecycle` — `email_verified_at`, `role`, `onboarding_completed_at`, `locale`, `password_hash` nullable + bảng `verification_tokens` và `oauth_accounts`
- `1799000000000_m3-goals-freeze-reminders` — `daily_goal`, `streak_freezes`, `last_freeze_used_at`, `email_reminders_enabled`, `reminder_hour`, `timezone`, `last_reminder_sent_at` trên `users`

Cũng có thể tham khảo toàn bộ schema mới nhất tại `backend/db/schema.sql`.

---

## 5. Chạy ứng dụng

Mở **2 terminal**:

```bash
# Terminal 1 — API
npm run dev:backend      # http://localhost:5000  (health: /api/health)

# Terminal 2 — Web
npm run dev:frontend     # http://localhost:3001
```

Nếu muốn chạy frontend trên cổng `3000`:

```bash
cd frontend && npx next dev -p 3000
```

> Lưu ý: Không chạy `npm run build` (`next build`) trong lúc `next dev` đang chạy vì sẽ ghi đè thư mục `frontend/.next` làm chunk tĩnh bị lỗi. Nếu lỡ chạy, hãy dừng `next dev`, xoá `frontend/.next` rồi khởi động lại.

---

## 6. Auth & Bảo mật

1. `POST /api/auth/signup`, `POST /api/auth/signin`, hoặc Google OAuth callback → server set 3 cookie:
   - `fl_access` — JWT 15 phút, `HttpOnly`, `path=/`
   - `fl_refresh` — token opaque 48 byte, `HttpOnly`, `path=/api/auth`
   - `fl_session` — cờ `1`, `HttpOnly`, `path=/` (để `frontend/proxy.ts` nhận biết phiên)
2. Client **không** lưu token trong `localStorage`; mọi request dùng `withCredentials: true` và refresh single-flight trong `frontend/lib/api-client.ts`.
3. Refresh token xoay vòng mỗi lần refresh; nếu token đã revoke bị dùng lại (**reuse detection**) → thu hồi toàn bộ token family.
4. Token xác thực email (`24h`) và đặt lại mật khẩu (`1h`) lưu dạng hash SHA-256 trong `verification_tokens`, dùng 1 lần (`FOR UPDATE`) và được dọn định kỳ.
5. `helmet` gắn security headers mặc định; `originGuard` chặn CSRF cross-origin ở các method thay đổi dữ liệu.

### Production (Vercel → Render)

```env
COOKIE_SAMESITE=none
COOKIE_SECURE=true
CORS_ORIGINS=https://<your-app>.vercel.app
APP_URL=https://<your-app>.vercel.app
API_PUBLIC_URL=https://<your-backend>.onrender.com
```

---

## 7. Rate limit & validation

Cấu hình tập trung duy nhất tại `backend/middleware/rateLimit.ts` (`express-rate-limit`):

- `/api/auth/signup` và `/api/auth/signin` và `/api/auth/reset-password`: 10 request / 15 phút / IP
- `/api/auth/forgot-password`: 5 request / 15 phút / IP
- `/api/auth/resend-verification`: 5 request / 15 phút / user
- `/api/auth/refresh`: 120 request / 15 phút / IP
- `/api/ai/generate`, `/preview`, `/preview-file`, `/paths/generate`: 20 request / giờ / user
- `/api/ai/explain`, `/coach`, `/roleplay`: 60 request / giờ / user
- Toàn API: 1000 request / 15 phút / IP (`RATE_LIMIT_DISABLED=true` khi test/load-test).

---

## 8. Spaced repetition (SM-2 4 mức)

- 4 mức đánh giá: `again` (lại từ đầu, tăng `lapses`), `hard`, `good`, `easy` (vẫn tương thích ngược `difficulty`: `hard`/`medium`/`easy`).
- `cards.interval_days`, `ease_factor`, `repetitions`, `lapses`, `state` (`new`/`learning`/`review`/`relearning`), `next_review` lưu trực tiếp theo đồng hồ database (`CURRENT_TIMESTAMP`).
- Mọi lượt ôn được ghi vào `review_logs` kèm `response_time_ms` phục vụ thống kê & heatmap.

---

## 9. Logging (pino)

- Mọi request có `requestId` (lấy từ header `x-request-id` hoặc sinh UUID). Đặt `LOG_PRETTY=true` khi dev để đọc dễ.
- Token & duration gọi OpenRouter được log và ghi vào `ai_usage_logs`.
- Mọi lỗi DB và unhandled error (5xx) được log có cấu trúc kèm `requestId`, `path`, `method`.

---

## 10. Test & Kiểm tra build

### Unit tests (không cần kết nối Postgres)

```bash
cd backend
npm run test:unit                     # 5 files / 28 tests (shared schemas, SRS, content, AI helpers, M1 auth lifecycle)
npx tsx ../frontend/tests/cloze.test.ts
npx tsx ../frontend/tests/study-engine.test.ts
```

### Integration test (Vitest + Supertest + Postgres thật)

```bash
npm test                              # chạy toàn bộ tests trong backend/tests/ với TEST_DATABASE_URL
```

### Typecheck & Build

```bash
npm run check:shared
cd backend && npx tsc --noEmit && npm run build
cd frontend && npx tsc --noEmit --incremental false && npm run build
```

### E2E (Playwright)

```bash
cd frontend
npm run test:e2e:install
npm run test:e2e
```

---

## 11. API chính

| Method | Endpoint | Ghi chú |
| --- | --- | --- |
| GET | `/api/health` | Liveness + DB readiness (`SELECT 1`, `200`/`503`) |
| GET | `/api/auth/providers` | Trạng thái bật Google OAuth |
| POST | `/api/auth/signup` / `signin` / `refresh` / `logout` | Cookie-based auth + token rotation |
| GET | `/api/auth/profile` | Thông tin user hiện tại (`emailVerified`, `hasPassword`, `role`) |
| POST | `/api/auth/verify-email` / `resend-verification` | Xác thực email |
| POST | `/api/auth/forgot-password` / `reset-password` | Quên & đặt lại mật khẩu |
| POST | `/api/auth/change-password` / `revoke-all-sessions` | Đổi mật khẩu & thu hồi toàn bộ phiên |
| GET | `/api/auth/oauth/google` / `callback` | Google OAuth PKCE |
| GET/PUT/DELETE | `/api/users/me` | Hồ sơ & xoá tài khoản |
| POST | `/api/users/avatar` | Upload avatar lên Supabase Storage |
| GET/POST | `/api/decks`, GET/PUT/DELETE `/api/decks/:id` | CRUD bộ thẻ dual-track |
| POST | `/api/cards`, `/api/cards/bulk`, `/api/cards/upload-image` | Tạo lẻ, lưu hàng loạt từ preview, upload ảnh |
| GET | `/api/cards/deck/:deckId`, `.../due`, `/api/cards/due/today` | Danh sách thẻ, thẻ đến hạn theo deck & toàn bộ hôm nay |
| POST | `/api/cards/:id/review` | Chấm SM-2 (`again`/`hard`/`good`/`easy`) |
| POST/GET | `/api/sessions`, `/api/sessions/stats` | Lưu phiên học & thống kê dashboard |
| POST | `/api/ai/generate`, `/preview`, `/preview-file` | Sinh thẻ & preview từ topic/text/`.txt`/`.md`/`.pdf` |
| POST | `/api/ai/explain`, `/coach`, `/roleplay` | AI giải thích trên thẻ & Practice Coach |
| GET/POST/DELETE | `/api/ai/paths`, `/paths/generate`, `/paths/apply`, `/paths/:id` | Lộ trình học AI |

---

## 12. Cấu trúc thư mục

```text
.
├── backend/
│   ├── auth/                 # JWT, cookie helpers, refresh token, public-user mapper
│   ├── config.ts             # env parsing (cookie/CORS/email/OAuth/log)
│   ├── controllers/          # auth, deck, card, session, ai, user
│   ├── db/                   # pool, queries, refresh-tokens, verification-tokens, schema.sql
│   ├── logger.ts             # pino
│   ├── middleware/           # auth, rateLimit, originGuard, validate
│   ├── migrations/           # node-pg-migrate ESM migrations
│   ├── services/             # srs, content, email, oauth, ai/
│   ├── shared/schemas.ts     # bản copy (auto-generated)
│   ├── src/app.ts            # createApp() (Helmet, CORS, routes, health)
│   ├── src/index.ts          # listen + housekeeping + graceful shutdown
│   └── tests/                # Vitest unit & integration tests
├── docs/
│   └── COMMERCIAL_ROADMAP.md # Lộ trình thương mại hóa M1–M5
├── frontend/
│   ├── app/                  # App Router (/, decks, study, paths, login, register, forgot/reset-password, verify-email, settings, terms, privacy)
│   ├── components/           # Warm Paper / Graphite + Terracotta Ink UI components
│   ├── context/auth-context.tsx
│   ├── hooks/ services/ lib/ # TanStack Query hooks, axios services, SM-2/cloze helpers
│   ├── proxy.ts              # Route guard bằng session cookies
│   └── e2e/                  # Playwright E2E
├── shared/schemas.ts         # Nguồn duy nhất cho Zod schema
└── scripts/sync-shared.mjs   # Đồng bộ shared/schemas.ts sang FE/BE
```

Sau khi sửa `shared/schemas.ts`:

```bash
npm run sync:shared
npm run check:shared
```
