# FlashLearn

Ứng dụng học flashcard dùng AI, có ôn tập ngắt quãng (spaced repetition) theo thuật toán SM-2.

- **Frontend:** Next.js 16 (App Router) + React 19 + TypeScript + Tailwind/shadcn — cổng **3001**
- **Backend:** Express 5 + TypeScript — cổng **5000**
- **Database:** PostgreSQL (Supabase host qua pooler)
- **AI:** OpenRouter (chuỗi model free + fallback)
- **Auth:** JWT ngắn hạn + refresh token xoay vòng, lưu trong **httpOnly cookie**

> Repo này gồm 2 project triển khai độc lập (`backend/` → Render, `frontend/` → Vercel).
> Vì vậy `shared/schemas.ts` được copy sang từng project bằng `npm run sync:shared`
> và có test chống lệch (xem `backend/tests/shared-schemas.test.ts`).

---

## 1. Yêu cầu môi trường

- Node.js ≥ 20
- npm ≥ 10
- Một database PostgreSQL. Khuyến nghị dùng Supabase (miễn phí) hoặc Postgres local.

---

## 2. Cài đặt

```bash
# từ thư mục root
npm run install:all
# tương đương:
#   npm --prefix backend install
#   npm --prefix frontend install
```

Lưu ý: `backend/package.json` có `postinstall` chạy `tsc`; nếu build lỗi thì lần
`npm install` đầu tiên cũng báo lỗi (cố ý — build đỏ tốt hơn lỗi runtime).

---

## 3. Cấu hình biến môi trường

```bash
cp backend/.env.example backend/.env
```

Sau đó điền các giá trị thật. Các biến quan trọng:

| Biến | Ý nghĩa |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối Postgres (Supabase **pooler**, xem bên dưới) |
| `JWT_SECRET` | Chuỗi random ≥ 16 ký tự, sinh bằng `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `ACCESS_TOKEN_TTL` | Tuổi access token, mặc định `15m` |
| `REFRESH_TOKEN_TTL_DAYS` | Tuổi refresh token, mặc định `30` |
| `COOKIE_SAMESITE` | `lax` khi dev (local), `none` khi production cross-site |
| `COOKIE_SECURE` | `false` khi dev http, `true` khi production https |
| `CORS_ORIGINS` | Danh sách origin frontend, phân tách bằng dấu phẩy |
| `OPENROUTER_API_KEY` | Key gọi AI |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Chỉ cần cho upload avatar (Supabase Storage) |
| `TEST_DATABASE_URL` | Database riêng cho integration test (bị xoá & migrate lại mỗi lần chạy) |

Frontend cần `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

### Supabase: dùng host pooler, không dùng host direct

Host `db.<project-ref>.supabase.co` chỉ có IPv6 và thường lỗi
`getaddrinfo ENOTFOUND` / timeout. Luôn dùng:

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

Migrations nằm ở `backend/migrations/`, dùng `node-pg-migrate`.
Migration quan trọng:

- `1794740000000_auth-hardening-and-interval-days` — bảng `refresh_tokens` + cột `cards.interval_days`
- `1794750000000_backfill-interval-days` — điền `interval_days` cho card cũ (trước đây phải đoán interval)

Bảng có thể tạo nhanh từ `backend/db/schema.sql` nếu muốn (dùng cho DB trắng).

---

## 5. Chạy ứng dụng

Mở **2 terminal**:

```bash
# Terminal 1 — API
npm run dev:backend      # http://localhost:5000  (health: /api/health)

# Terminal 2 — Web
npm run dev:frontend     # http://localhost:3001
```

Hoặc chạy trực tiếp trong từng thư mục: `cd backend && npm run dev`,
`cd frontend && npm run dev`.

Sau khi đổi code backend, dev server dùng `tsx watch` nên tự reload.

---

## 6. Auth: cookie httpOnly + refresh token

Luồng đăng nhập:

1. `POST /api/auth/signup` hoặc `POST /api/auth/signin` → server set 3 cookie:
   - `fl_access` — JWT 15 phút, `HttpOnly`, `path=/`
   - `fl_refresh` — token opaque 48 byte, `HttpOnly`, `path=/api/auth` (chỉ gửi tới endpoint auth)
   - `fl_session` — cờ `1`, `HttpOnly`, `path=/` (để middleware biết còn refresh token)
2. Client **không** đọc/ghi token trong `localStorage`. Mọi request dùng `withCredentials: true`.
3. Khi access token hết hạn, `frontend/lib/api-client.ts` tự gọi `POST /api/auth/refresh`
   đúng **một lần** (single-flight), rồi retry request gốc.
4. `POST /api/auth/logout` thu hồi refresh token trong DB và xoá cookie.

Bảo vệ bổ sung:

- Refresh token xoay vòng mỗi lần refresh; token cũ bị đánh dấu revoked.
- Phát hiện **reuse**: nếu token đã revoke được dùng lại → thu hồi toàn bộ "family"
  (giả định token bị đánh cắp).
- CSRF: `originGuard` chặn request `POST/PUT/PATCH/DELETE` có `Origin` không nằm trong
  `CORS_ORIGINS`. Kết hợp `SameSite` (lax khi dev, none+secure khi cross-site).
- CORS whitelist + `credentials: true`.

### Production (Vercel → Render)

Frontend và backend khác domain nên bắt buộc:

```env
COOKIE_SAMESITE=none
COOKIE_SECURE=true
CORS_ORIGINS=https://<your-app>.vercel.app
```

Nếu chưa cấu hình đúng, trình duyệt sẽ **không lưu cookie** và người dùng bị đá về `/login`.

---

## 7. Rate limit & validation

- `express-rate-limit`:
  - `/api/auth/signup` và `/api/auth/signin`: 10 request / 15 phút / IP
  - `/api/auth/refresh`: 120 request / 15 phút / IP
  - `/api/ai/*`: 20 request / giờ / **user** (fallback IP)
  - toàn API: 1000 request / 15 phút / IP
- Zod schema dùng chung ở `shared/schemas.ts` (copy sang FE/BE).
  Request sai trả `400` với:
  ```json
  { "message": "Validation failed", "code": "VALIDATION_ERROR", "errors": [{ "path": "password", "message": "..." }] }
  ```
- Giới hạn có thể tắt khi test/load-test bằng `RATE_LIMIT_DISABLED=true`.

---

## 8. Spaced repetition (SM-2 chính xác)

Trước đây interval được đoán từ số lần ôn nên sai dần. Hiện tại `cards.interval_days`
lưu interval thật và công thức là SM-2 chuẩn:

```
q: hard = 2, medium = 4, easy = 5
EF' = EF + (0.1 - (5-q) * (0.08 + (5-q) * 0.02)), tối thiểu 1.3

q < 3  → repetitions = 0, interval = 1 ngày (học lại)
n = 1  → interval = 1
n = 2  → interval = 6
n > 2  → interval = round(interval_trước * EF_trước)
```

- Card mới: `repetitions = 0`, `interval_days = 0`, `next_review = now` → **đến hạn ngay**.
- Mọi phép tính ngày giờ dùng **đồng hồ database** (`CURRENT_TIMESTAMP`) để tránh lệch
  timezone giữa máy dev và server.

---

## 9. Logging (pino)

Mọi request có `requestId` (lấy từ header `x-request-id` hoặc sinh UUID) và trả lại
trong response header `x-request-id`.

- Log JSON mặc định; đặt `LOG_PRETTY=true` để đọc dễ ở local.
- `LOG_LEVEL=trace|debug|info|warn|error|silent`.
- Thời gian gọi AI được log theo từng model:

```json
{ "level": 30, "model": "google/gemini-2.0-flash-001", "durationMs": 1834,
  "requested": 10, "returned": 10, "ok": true, "msg": "ai_model_success" }
```

Các event hữu ích: `ai_model_failed`, `ai_model_error`, `ai_generation_finished`,
`signin_success`, `signin_bad_password`, `refresh_token_reuse_detected`,
`db_query_failed`, `card_review_scheduled`.

> Lỗi DB được **throw lại nguyên bản** (không bọc thành "Database query failed"),
> nên log giữ được `code`, `detail`, `constraint` của Postgres.

---

## 10. Test

### Integration test (Vitest + Supertest + Postgres thật)

```bash
npm test
```

- File: `backend/tests/auth.test.ts`, `backend/tests/deck-card.test.ts`,
  `backend/tests/shared-schemas.test.ts`
- Dùng database riêng `flashcard_test` (lấy từ `TEST_DATABASE_URL`).
  Global setup **tự tạo DB nếu chưa có**, `DROP SCHEMA public CASCADE` rồi migrate lại.
- Bao phủ: signup/signin cookie, refresh rotation, reuse detection, logout,
  deck/card CRUD + phân quyền, SM-2 (1 → 6 → interval×EF), session + streak,
  validation, schema dùng chung không lệch.
- Không chạy song song (`fileParallelism: false`) vì dùng chung DB.
- `TEST_DEBUG=1 npm test` để bật log debug.

> ⚠️ Không trỏ `TEST_DATABASE_URL` vào DB production: mỗi lần chạy sẽ xoá sạch schema.

### E2E (Playwright)

```bash
cd frontend
npm run test:e2e:install   # tải Chromium, chỉ cần 1 lần
npm run test:e2e           # tự start backend :5000 + frontend :3001
```

Kịch bản: **đăng ký → tạo deck → thêm card → học → màn hình "Session Complete!"**
(`frontend/e2e/auth-deck-study.spec.ts`).

Nếu đã có dev server đang chạy, Playwright sẽ tái sử dụng (trừ khi `CI=1`).

---

## 11. API chính

| Method | Endpoint | Ghi chú |
| --- | --- | --- |
| POST | `/api/auth/signup` | rate limit, zod |
| POST | `/api/auth/signin` | rate limit, zod |
| POST | `/api/auth/refresh` | xoay refresh token |
| POST | `/api/auth/logout` | thu hồi refresh token |
| GET | `/api/auth/profile` | cần access cookie |
| GET/POST | `/api/decks` | list / create |
| GET/PUT/DELETE | `/api/decks/:id` | kiểm tra quyền sở hữu |
| GET/POST | `/api/cards` | tạo card (due ngay) |
| GET | `/api/cards/deck/:deckId` | list card |
| GET | `/api/cards/deck/:deckId/due` | card đến hạn |
| POST | `/api/cards/:id/review` | SM-2 (`hard`/`medium`/`easy`) |
| POST | `/api/sessions` | lưu phiên học + streak |
| GET | `/api/sessions/stats` | streak, total cards, số học hôm nay |
| POST | `/api/ai/generate` | OpenRouter, rate limit theo user |
| GET | `/api/health` | health check cho Render/Playwright |

---

## 12. Cấu trúc thư mục

```
.
├── backend/
│   ├── auth/                 # JWT + cookie + refresh token helpers
│   ├── config.ts             # env parsing (cookie/CORS/log)
│   ├── controllers/          # auth, deck, card, session, ai, user
│   ├── db/                   # pool, queries (SM-2), refresh_tokens
│   ├── logger.ts             # pino
│   ├── middleware/           # auth, rateLimit, originGuard, validate
│   ├── migrations/
│   ├── shared/schemas.ts     # bản copy (auto-generated)
│   ├── src/app.ts            # createApp() — dùng cho cả server và test
│   ├── src/index.ts          # listen + graceful shutdown
│   └── tests/                # Vitest + Supertest
├── frontend/
│   ├── app/ components/ hooks/ services/
│   ├── context/auth-context.tsx
│   ├── lib/api-client.ts     # withCredentials + refresh & retry
│   ├── lib/shared/schemas.ts # bản copy (auto-generated)
│   ├── proxy.ts              # middleware chặn route khi chưa đăng nhập
│   ├── e2e/                  # Playwright
│   └── playwright.config.ts
├── shared/schemas.ts         # nguồn duy nhất cho zod schema
└── scripts/sync-shared.mjs   # copy sang FE/BE
```

Sau khi sửa `shared/schemas.ts`:

```bash
npm run sync:shared   # copy
npm run check:shared  # CI: fail nếu lệch
```

---

## 13. Deploy

**Backend (Render)**

- Root Directory: `backend`
- Build: `npm install && npm run build`
  (nếu service đặt `NODE_ENV=production`, dùng `npm install --include=dev && npm run build`
  để có `typescript` cho bước build)
- Start: `npm start` (chạy `node dist/src/index.js`)
- Env: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGINS`, `COOKIE_SAMESITE=none`,
  `COOKIE_SECURE=true`, `OPENROUTER_API_KEY`, (tuỳ chọn) Supabase Storage
- Health check: `/api/health`

**Frontend (Vercel)**

- Root Directory: `frontend`
- Env: `NEXT_PUBLIC_API_URL=https://<backend>.onrender.com`
- Build phải pass TypeScript (`ignoreBuildErrors` đã tắt).

---

## 14. Bảo mật: secret đã từng bị commit

`backend/.env` cũ từng bị đẩy lên git. **Đã xử lý:**

- `.env` bị untracked và nằm trong `.gitignore`.
- `JWT_SECRET` đã được **rotate** (giá trị mới chỉ nằm trong `.env` local / dashboard).
  Rotate JWT làm mọi token cũ mất hiệu lực — đây là hành vi mong muốn.

**Còn phải làm thủ công** (không thể tự động từ repo):

- [ ] Rotate **mật khẩu database Supabase**: Dashboard → Project Settings → Database → Reset database password → cập nhật `DATABASE_URL` ở Render và `.env` local.
- [ ] Rotate **`OPENROUTER_API_KEY`**: openrouter.ai → Keys → tạo key mới, xoá key cũ → cập nhật Render.
- [ ] Rotate **`SUPABASE_SERVICE_ROLE_KEY`**: Dashboard → Project Settings → API → JWT Settings → rotate (lưu ý: rotate JWT secret ảnh hưởng mọi key Supabase).
- [ ] (Nên làm) Lọc lịch sử git bằng `git filter-repo`/BFG nếu repo là public, rồi force-push.

---

## 15. Troubleshooting

| Triệu chứng | Nguyên nhân thường gặp |
| --- | --- |
| `getaddrinfo ENOTFOUND db.xxx.supabase.co` | Dùng host direct (IPv6). Đổi sang host pooler như mục 3. |
| Đăng nhập xong vẫn bị đá về `/login` | Cookie không được lưu: kiểm tra `COOKIE_SAMESITE`/`COOKIE_SECURE` và `CORS_ORIGINS` (phải khớp origin frontend, `https`). |
| `429 RATE_LIMITED` | Vượt rate limit; đặt `RATE_LIMIT_DISABLED=true` khi test local. |
| `401 TOKEN_EXPIRED` | Access token hết hạn — client phải gọi `/api/auth/refresh` (đã tự động trong `api-client`). |
| Test báo lỗi kết nối DB | Chưa có `TEST_DATABASE_URL`, hoặc sai mật khẩu; xem log global setup. |
| Playwright báo thiếu browser | Chạy `cd frontend && npm run test:e2e:install`. |
