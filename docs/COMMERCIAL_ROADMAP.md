# FlashLearn — Lộ trình Thương mại hóa (Commercial Launch Roadmap)

> **Dự án:** FlashLearn (Dual-track Active Recall & AI Copilot Platform)  
> **Mục tiêu:** Nâng cấp từ MVP hoàn chỉnh cốt lõi học tập lên sản phẩm thương mại sẵn sàng thu phí, kiểm soát chi phí AI, giữ chân người dùng và tăng trưởng tự nhiên.

---

## Tổng quan 5 Milestones

| Milestone | Mục tiêu thương mại | Kết quả bàn giao chính |
| :--- | :--- | :--- |
| **M1 — Auth, Bảo mật & Production** | An toàn để mở Public Beta | Verify email, Forgot/Reset Password thật, Google OAuth, `helmet`, Healthcheck DB, Legal đầy đủ, đồng bộ UI các trang phụ |
| **M2 — Billing & Kiểm soát chi phí AI** | Sẵn sàng thu tiền & tránh lỗ API | Gói Free/Pro, Cổng thanh toán + Webhook, Credit/Quota AI theo gói, tách Paid AI Models, trang `/pricing` & Billing |
| **M3 — Activation, Retention & Analytics** | Tăng tỷ lệ giữ chân Day-7 & chuyển đổi | Onboarding 60s, Import/Export (CSV/Quizlet/Anki), `/analytics` (Recharts), Daily Goal + Streak Freeze, Email nhắc ôn bài |
| **M4 — Growth Engine & Lợi thế bản Pro** | Kéo traffic SEO & tạo lý do nâng cấp Pro | `/explore` (Public deck + Clone + SEO), `sitemap`/`robots`/OG, PostHog funnel, Neural TTS + Storage cache, URL/YouTube → Cards, FSRS |
| **M5 — PWA Mobile, i18n & Admin Ops** | Tối ưu mobile, mở rộng VN/Global, vận hành | PWA + Offline queue, Đa ngôn ngữ (EN/VI), `/admin` (quản trị user, chi phí AI, kiểm duyệt deck) |

---

## Chi tiết từng Milestone

### Milestone 1 — Hoàn thiện Auth, Bảo mật & Production Hardening

**Mục tiêu:** Đóng toàn bộ lỗ hổng chặn launch và loại bỏ các màn hình placeholder.

#### 1. Database & Migration (`backend/migrations/1798000000000_m1-auth-lifecycle.js` + [schema.sql](../backend/db/schema.sql))
- [x] Mở rộng bảng `users`: `email_verified_at TIMESTAMP`, `role TEXT DEFAULT 'user' CHECK (role IN ('user','admin'))`, `onboarding_completed_at TIMESTAMP`, `locale VARCHAR(8) DEFAULT 'en'`.
- [x] Thêm bảng `verification_tokens` (`user_id`, `token_hash`, `type IN ('verify_email','reset_password')`, `expires_at`, `used_at`).
- [x] Thêm bảng `oauth_accounts` (`user_id`, `provider`, `provider_account_id`, unique `(provider, provider_account_id)`).
- [x] Cho phép `users.password_hash` nullable với user chỉ đăng nhập qua OAuth.

#### 2. Backend Email & Auth Service
- [x] Tạo `backend/services/email.service.ts` (Adapter dùng **Resend** hoặc SMTP; chế độ dev log link ra console khi chưa cấu hình key).
- [x] Bổ sung routes trong [auth.routes.ts](../backend/routes/auth.routes.ts) và [auth.controller.ts](../backend/controllers/auth.controller.ts):
  - [x] `POST /api/auth/verify-email` & `POST /api/auth/resend-verification`
  - [x] `POST /api/auth/forgot-password` (luôn trả `200` tránh account enumeration) & `POST /api/auth/reset-password` (revoke toàn bộ refresh token cũ của user)
  - [x] `POST /api/auth/change-password` & `POST /api/auth/revoke-all-sessions`
  - [x] `GET /api/auth/oauth/google` & `GET /api/auth/oauth/google/callback` (PKCE/state cookie, tạo hoặc liên kết user, cấp cặp cookie `fl_access` / `fl_refresh` chuẩn hiện tại)
- [x] Cập nhật [shared/schemas.ts](../shared/schemas.ts) và chạy `npm run sync:shared`.

#### 3. Production Hardening ([app.ts](../backend/src/app.ts) & [config.ts](../backend/config.ts))
- [x] Cài và gắn `helmet` với CSP/HSTS an toàn.
- [x] Nâng cấp `GET /api/health` kiểm tra `SELECT 1` trên Postgres (trả `503` nếu DB down) + graceful shutdown (`SIGTERM`/`SIGINT` đóng HTTP server & `pg.Pool`).
- [ ] Tích hợp Sentry (`@sentry/node` & `@sentry/nextjs`, kích hoạt theo env `SENTRY_DSN`). *(Hoãn gắn `@sentry/node` thật tới lúc deploy production; đã gỡ HTTP client tự chế trong `monitoring.ts` theo review #9.)*

#### 4. Frontend Auth, Legal & Đồng bộ UI (`/unslop`)
- [x] Nối API thật cho [forgot-password/page.tsx](../frontend/app/forgot-password/page.tsx), thêm `/reset-password` và `/verify-email`.
- [x] Hiển thị banner nhắc xác thực email cho tài khoản chưa verify + nút **Continue with Google** ở `/login` và `/register`.
- [x] Hoàn thiện nội dung pháp lý thực tế cho [terms/page.tsx](../frontend/app/terms/page.tsx) & [privacy/page.tsx](../frontend/app/privacy/page.tsx) (thanh toán/hoàn tiền, xử lý dữ liệu qua LLM bên thứ ba, quyền xuất & xóa dữ liệu).
- [x] Đồng bộ hệ thiết kế **Warm Paper / Graphite + Terracotta Ink** cho `/login`, `/register`, `/forgot-password`, `/study`, `/decks/new`, `/paths`, `/decks/[id]/coach` và `/settings`.

> **Nhật ký hoàn thành Milestone 1:** Đã hoàn thiện kiểm thử unit (`28/28` pass), build production FE/BE, bổ sung fallback CORS cho cả `localhost:3001` và `localhost:3000` trong [config.ts](../backend/config.ts), và dọn bỏ middleware rate-limit trùng lặp cũ (`backend/middleware/rate-limit.ts`), thống nhất dùng [rateLimit.ts](../backend/middleware/rateLimit.ts).

### Milestone 1 — Audit & Security Fixes (Ponytail Review)

**Must fix (Bugs & Security Risks):**
- [x] **1. Tránh gọi `/api/auth/verify-email` 2 lần** ([verify-email/page.tsx](../frontend/app/verify-email/page.tsx)): Deduplicate request theo token và bỏ `isAuthenticated` khỏi `useEffect` deps để tránh Strict Mode / auth hydration gửi lại token dùng 1 lần và làm màn hình lật sang lỗi.
- [x] **2. Chặn OAuth pre-hijacking** ([auth.controller.ts](../backend/controllers/auth.controller.ts), [queries.ts](../backend/db/queries.ts)): Khi Google OAuth liên kết vào tài khoản email chưa verify trước đó (`email_verified_at IS NULL`), xoá `password_hash = NULL` và gọi `revokeAllUserTokens` trước khi tạo phiên mới.
- [x] **3. Chặn mất email im lặng & lộ token log ở production** ([email.service.ts](../backend/services/email.service.ts)): Khi `config.isProd && !config.email.resendApiKey`, throw lỗi ngay thay vì log link chứa token bản rõ ra server log.
- [x] **4. Thêm timeout cho `fetch` ra bên ngoài** ([email.service.ts](../backend/services/email.service.ts), [oauth.service.ts](../backend/services/oauth.service.ts)): Gắn `signal: AbortSignal.timeout(10_000)` cho mọi lời gọi Resend và Google OAuth.

**Should fix (Reliability, Tests & Lean):**
- [x] **5. Đưa `GET /api/health` lên trước `globalLimiter` và `originGuard`** ([app.ts](../backend/src/app.ts)): Tránh uptime/proxy healthcheck bị dính `429 RATE_LIMITED`.
- [x] **6. Bổ sung test tích hợp & unit cho vòng đời auth M1** ([auth.test.ts](../backend/tests/auth.test.ts), [m1-auth-lifecycle.test.ts](../backend/tests/m1-auth-lifecycle.test.ts)): Kiểm thử trọn vòng verify email, forgot/reset password (thu hồi refresh token cũ), change password, revoke-all-sessions, `toPublicUser`, và fail-closed khi thiếu `RESEND_API_KEY` ở production.
- [x] **7. Xoá checkbox `"Keep me signed in"` không hoạt động** ([login/page.tsx](../frontend/app/login/page.tsx)): Gỡ bỏ state `rememberMe` giả để tránh hiểu nhầm bảo mật về thời hạn cookie.
- [x] **8. Gom `publicUser` / `mapUser` thành helper dùng chung `toPublicUser`** ([public-user.ts](../backend/auth/public-user.ts), [auth.controller.ts](../backend/controllers/auth.controller.ts), [user.controller.ts](../backend/controllers/user.controller.ts)): Tránh lệch dữ liệu user giữa các endpoint.
- [x] **9. Gỡ `backend/services/monitoring.ts` tự viết** ([app.ts](../backend/src/app.ts), [config.ts](../backend/config.ts)): Bỏ HTTP Store client tự chế (thiếu stack trace) cho đến khi cài `@sentry/node` thật khi deploy production.

---

### Milestone 2 — Hệ thống Thanh toán, Gói cước & Kiểm soát chi phí AI

**Mục tiêu:** Bảo vệ biên lợi nhuận khi có user thật và bắt đầu thu phí gói Pro.

#### 1. Database & Migration (`backend/migrations/..._m2-billing-and-quotas.js`)
- [ ] Mở rộng `users`: `plan TEXT DEFAULT 'free' CHECK (plan IN ('free','pro','team'))`, `plan_expires_at TIMESTAMP NULL`, `billing_customer_id TEXT NULL`.
- [ ] Thêm bảng `subscriptions` (`user_id`, `provider`, `external_sub_id`, `status`, `price_id`, `current_period_start`, `current_period_end`, `cancel_at_period_end`).
- [ ] Thêm bảng `payment_events` (`provider`, `event_id` UNIQUE, `event_type`, `payload JSONB`, `processed_at`) để đảm bảo **webhook idempotency**.

#### 2. Hệ thống Quota AI & Tách Model Free / Paid
- [ ] Tạo `backend/services/quota.service.ts`: định nghĩa hạn mức tháng theo gói (ví dụ Free: 10 lượt tạo deck AI, 20 lượt Explain/Coach, tối đa 100 thẻ/deck; Pro: 200 lượt tạo deck AI, 500 lượt Explain/Coach, không giới hạn deck), thống kê từ bảng `ai_usage_logs` (kèm index theo tháng) hoặc bảng counter tháng.
- [ ] Tạo middleware `requireAiQuota(actionType)` gắn trước các route AI → trả `402` hoặc `429` kèm mã `QUOTA_EXCEEDED` + thông tin gói để frontend bật modal nâng cấp.
- [ ] Nâng cấp [openrouter.client.ts](../backend/services/ai/openrouter.client.ts):
  - [ ] Tách `FREE_MODELS` và `PRO_MODELS` cấu hình qua env (`AI_FREE_MODELS`, `AI_PRO_MODELS`), bỏ hardcode GitHub `HTTP-Referer` (dùng `APP_URL`).
  - [ ] Tính `estimated_cost_usd` lưu vào `ai_usage_logs` + circuit-breaker trần chi phí ngày.
- [ ] Nâng cấp [rateLimit.ts](../backend/middleware/rateLimit.ts) hỗ trợ Redis store (`rate-limit-redis` / Upstash) khi có `REDIS_URL` để chạy multi-instance.

#### 3. Payment Adapter & Webhooks
- [ ] Tạo `backend/services/billing/` theo kiến trúc Adapter (chạy song song **Stripe / LemonSqueezy** cho quốc tế và **PayOS / SePay** cho chuyển khoản QR Việt Nam).
- [ ] Endpoints:
  - [ ] `GET /api/billing/plans`
  - [ ] `GET /api/billing/status` (plan + quota đã dùng)
  - [ ] `POST /api/billing/checkout`
  - [ ] `POST /api/billing/portal`
  - [ ] `POST /api/billing/webhook/:provider` (mount với `express.raw()` để verify chữ ký HMAC trước `express.json()`)

#### 4. Frontend Pricing & Billing UX
- [ ] Tạo trang công khai `/pricing` (so sánh Free vs Pro, toggle Tháng/Năm, FAQ).
- [ ] Thêm thanh hiển thị quota AI còn lại trong Sidebar/AI Studio + `UpgradeModal` khi chạm hạn mức.
- [ ] Thêm tab **Billing & Plan** trong `/settings` (xem gói hiện tại, ngày gia hạn, lịch sử quota, nút quản lý gói).

---

### Milestone 3 — Activation, Retention & Learning Analytics (Phase 4 Core)

**Mục tiêu:** Đưa user đến "Aha moment" trong 60 giây và xây thói quen học mỗi ngày.

#### 1. Onboarding 60 giây (`/onboarding`)
- [x] User đăng ký mới chưa có deck sẽ được dẫn qua 3 bước gọn: Chọn mục tiêu (`Language` / `Knowledge`) → Chọn chủ đề/trình độ & Daily Goal → Tự động tạo 1 bộ thẻ khởi đầu (10 thẻ) để vào học ngay lập tức (hoặc bỏ qua).

#### 2. Import / Export Đa định dạng
- [x] **Import**: CSV / TSV (tự nhận diện delimiter + preview mapping cột), Quizlet copy-paste (`term\tdefinition`), JSON backup, và Anki `.apkg` (giải nén zip/sqlite lấy deck cơ bản).
- [x] **Export**: CSV / JSON cho từng deck hoặc toàn bộ tài khoản (đáp ứng cả nhu cầu backup & quyền xuất dữ liệu).

#### 3. Analytics Dashboard (`/analytics` — sử dụng `recharts`)
- [x] Migration thêm `daily_goal INT DEFAULT 20`, `streak_freezes INT DEFAULT 1`, `last_freeze_used_at DATE` vào `users`. *(Migration `1799000000000_m3-goals-freeze-reminders.js`.)*
- [x] API `GET /api/analytics/overview`: tỷ lệ nhớ (Retention Rate 7/30 ngày), biểu đồ số thẻ ôn theo ngày, dự báo số thẻ đến hạn 14 ngày tới, phân bổ trạng thái thẻ (`new / learning / review / relearning`), heatmap cả năm (365 ngày), top deck yếu nhất cần ôn.
- [x] Hiển thị thanh tiến độ **Daily Goal** trên Library & tính năng **Streak Freeze** (tự bảo vệ streak khi nghỉ 1 ngày).

#### 4. Nhắc ôn bài tự động (Retention Loop)
- [x] Thêm cấu hình `email_reminders_enabled`, `reminder_hour`, `timezone` trong `/settings`.
- [x] Tạo job/endpoint cron bảo vệ bằng `CRON_SECRET` (`POST /api/cron/reminders`) gửi email tổng hợp số thẻ đến hạn hôm nay cho user có thẻ đến hạn hoặc sắp mất streak.

### Milestone 3 — Audit & Security Fixes (Ponytail Review)

#### Must fix
- [x] **#1 Bulk insert drop fields:** Sửa `createCardsBulk` (`backend/db/queries.ts`) và các caller (`completeOnboarding`, `commitImportController`) để giữ đầy đủ `cardType`, `hint`, `explanation`, `imageUrl`, `audioUrl`, `metadata` (không nuốt lặng lẽ).
- [x] **#2 Register onboarding redirect race:** Sửa `frontend/app/register/page.tsx` dùng `user.onboardingCompleted` trong `useEffect` để điều hướng user mới sang `/onboarding` thay vì race về `/`.
- [x] **#3 Onboarding AI abuse & telemetry:** Chặn gọi AI onboarding lại khi user đã `onboarding_completed_at` (`409 ONBOARDING_ALREADY_COMPLETED`), gắn `aiLimiter` khi `useAi === true`, và gọi `logAiUsage` khi generate thành công.
- [x] **#4 Sequential bulk insert round-trips:** Tối ưu `createCardsBulk` dùng multi-row `INSERT` theo batch 100 dòng trong 1 transaction thay vì 500 query tuần tự.

#### Should fix
- [x] **#5 CSV/TSV extra columns:** Sửa `frontend/components/import-deck-dialog.tsx` để bảo toàn `hint`, `explanation` và `metadata.phonetic` từ `preview.mapping` khi map `rawRows`.
- [x] **#6 Reminder job scaling & race:** Lọc cooldown 20h + `LIMIT 200` ngay trong SQL, claim nguyên tử `last_reminder_sent_at` trước khi gửi, và gửi email theo batch song song 5 user (`backend/services/reminder.service.ts`).
- [x] **#7 Export cleanup & preview deduplication:** Xoá dead helpers (`getDeckExportUrl`, `getAccountExportUrl`), tách shared `triggerBlobDownload` (`frontend/lib/download.ts`), và bỏ nhân đôi `cards` trong CSV/TSV `/api/decks/import/preview`.

---

### Milestone 4 — Growth Engine, Community Library & Lợi thế bản Pro

**Mục tiêu:** Tạo nguồn user tự nhiên (SEO/Viral) và lý do thuyết phục để nâng cấp Pro.

#### 1. Thư viện cộng đồng (`/explore` & `/explore/[slug]`)
- [ ] Migration mở rộng `decks` (đã có `is_public`): thêm `slug VARCHAR(255) UNIQUE`, `clone_count INT DEFAULT 0`, `published_at TIMESTAMP`, `moderation_status TEXT DEFAULT 'approved'`.
- [ ] Trang `/explore` (public, không cần đăng nhập — không chặn trong [proxy.ts](../frontend/proxy.ts)): tìm kiếm, lọc theo `language`/`knowledge`, trình độ, ngôn ngữ; xem trước thẻ; nút **Clone to my library** (nếu chưa login → lưu `next` rồi login xong clone ngay).
- [ ] Bổ sung nút bật/tắt **Publish to Explore** và chia sẻ link ở trang chi tiết deck.

#### 2. SEO & Product Analytics
- [ ] Thêm `frontend/app/robots.ts`, `frontend/app/sitemap.ts` (tự sinh URL cho Landing, Pricing, và tất cả public decks), OpenGraph metadata động (`opengraph-image.tsx`) cho từng public deck.
- [ ] Tích hợp **PostHog** (opt-in theo env `NEXT_PUBLIC_POSTHOG_KEY`) đo funnel chuẩn: `signup_completed → onboarding_finished → first_deck_created → first_study_completed → quota_hit → checkout_started → pro_activated`.

#### 3. Nâng cấp Paid Moat (Pro Features)
- [ ] **Object Storage thống nhất** (tận dụng `@supabase/supabase-js` đã có hoặc Cloudflare R2): upload ảnh trực tiếp cho thẻ & lưu cache audio.
- [ ] **Neural TTS + Audio Cache**: endpoint `POST /api/ai/tts` cho gói Pro (dùng OpenAI TTS / Azure Speech), hash `(text, lang, voice)` để cache file `.mp3` trên Storage → phát lại nhanh và tối ưu chi phí.
- [ ] **Mở rộng nguồn AI Studio**: thêm tab **Web URL / YouTube Transcript** → trích xuất nội dung tạo flashcard.
- [ ] **Thuật toán FSRS (tùy chọn)**: thêm tùy chọn thuật toán lặp lại (`sm2` / `fsrs`) ở cấp user hoặc deck cho nhóm người học chuyên sâu.

---

### Milestone 5 — Mobile PWA, Đa ngôn ngữ (i18n) & Admin Console

**Mục tiêu:** Hoàn thiện trải nghiệm mobile hàng ngày và năng lực vận hành thương mại.

#### 1. PWA & Offline Study Mode
- [ ] Thêm `frontend/app/manifest.ts`, icons đa kích thước, service worker cache assets & dữ liệu phiên học.
- [ ] Lưu hàng đợi kết quả review (`review_logs`) vào `IndexedDB` khi mất mạng và tự đồng bộ khi có mạng lại.
- [ ] Tinh chỉnh UX học bằng 1 tay trên mobile (swipe/tap rating, tránh tràn bàn phím ảo ở chế độ Typing).

#### 2. Đa ngôn ngữ (i18n — EN & VI)
- [ ] Tạo hệ thống dictionary nhẹ (`next-intl` hoặc dictionary chuẩn hóa theo App Router), tách text UI ra `messages/en.json` và `messages/vi.json`, lưu lựa chọn vào `users.locale` + cookie.

#### 3. Admin Dashboard (`/admin`)
- [ ] Middleware `requireAdmin` ở backend (kiểm tra `users.role === 'admin'`).
- [ ] Trang `/admin` nội bộ:
  - [ ] Thống kê tăng trưởng (DAU/WAU, user mới, tỷ lệ Pro, doanh thu).
  - [ ] Bảng giám sát **AI Cost & Usage** (tổng token, chi phí ước tính theo model và top user dùng nhiều nhất từ `ai_usage_logs`).
  - [ ] Quản lý user (tìm kiếm, cấp/thu hồi Pro thủ công, khóa spammer) và kiểm duyệt báo cáo public deck.

---

## Tiêu chuẩn kiểm thử & triển khai xuyên suốt mọi Milestone

- **Schema Parity:** Mọi thay đổi Zod đều sửa tại [shared/schemas.ts](../shared/schemas.ts), chạy `npm run sync:shared` và qua `shared-schemas.test.ts`.
- **Database Migration:** Mọi migration viết ESM idempotent (`ifNotExists: true`), đồng bộ ngược vào [schema.sql](../backend/db/schema.sql), có bước verify `migrate` / `migrate:down`.
- **Kiểm thử bắt buộc sau mỗi Milestone:**
  - Backend: `npx tsc --noEmit`, `npm run build`, unit tests + integration tests (đặc biệt test webhook thanh toán, quota enforcement, reset password & session revocation).
  - Frontend: `npx tsc --noEmit --incremental false`, `npm run build`, Playwright E2E cho luồng chính (`Signup → Onboarding → Study → Quota/Pricing`).
- **Tính nhất quán thiết kế:** Giữ nghiêm ngặt hệ thiết kế Warm Paper / Graphite + Terracotta Ink đã duyệt ở mọi màn hình mới (`/pricing`, `/analytics`, `/explore`, `/onboarding`, `/admin`).

---

## 3 quyết định cần chốt trước khi bắt đầu Milestone 1

1. **Thị trường & Cổng thanh toán (M2):** Ưu tiên **Việt Nam (PayOS / SePay QR)**, **Quốc tế (Stripe / LemonSqueezy)**, hay **cả hai**?
2. **Nhà cung cấp hạ tầng (M1 & M4):** Sử dụng **Resend** (email) + **Supabase Storage** (ảnh/audio, tận dụng `@supabase/supabase-js` đã có) hay nhà cung cấp khác?
3. **Điểm bắt đầu:** Triển khai ngay **Milestone 1 (Auth, Bảo mật, Legal & đồng bộ UI trang phụ)** trước, hay đẩy **Milestone 3 (Analytics & Import/Export)** lên làm trước?
