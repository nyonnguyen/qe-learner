# 🏗️ DESIGN — QE-Learner (Master Technical Design)

> Nguồn sự thật kỹ thuật của dự án. Mọi implement phải bám tài liệu này. Cập nhật tại đây **trước** khi code khi có thay đổi kiến trúc.
> Yêu cầu gốc: `initial-document.md`. Phân tích nội dung tham khảo: `docs/reference-analysis/QE-AI-analysis.md`.

**Trạng thái:** v0.1 (2026-07-04) — bao phủ nền tảng + Hành tinh 1 (lát cắt đầu). Các hành tinh sau sẽ bổ sung dần.

---

## 1. Tầm nhìn & phạm vi

WebApp "vừa chơi vừa học" đào tạo Quality Engineering theo bản đồ **6 Hành tinh / 18 Level / ~90 module** + 3 DLC. Hai luồng song song: **Track A (AI-Powered)** và **Track B (Foundation)**, nối bằng cơ chế **Checkpoint** (không qua nền tảng thì bị khóa module AI).

**Lát cắt đầu (Phase 1):** Landing hấp dẫn → chọn Track → bản đồ hành tinh → **Hành tinh 1 (Foundation) đầy đủ 3 level, 15 module** → XP/Badge/tiến độ → Auth (Google/GitHub). Đây là 1 hành trình học trọn vẹn, chứng minh mọi cơ chế cốt lõi.

---

## 2. Tech stack (đã chốt)

| Tầng | Công nghệ | Ghi chú |
|---|---|---|
| Framework | **Next.js 15** (App Router, RSC) + **TypeScript strict** | Full-stack, 1 deployable |
| UI | **TailwindCSS v4** + **shadcn/ui** (Radix) + **Framer Motion** | Design system + hiệu ứng game |
| Bản đồ game | **SVG + Framer Motion** (không Phaser) | Bắt mắt mà nhẹ, dễ maintain |
| State (client) | **Zustand** + TanStack Query | Progress/session state |
| Backend | **Next.js Route Handlers** + **Server Actions** | Không tách service |
| ORM/DB | **Prisma** + **PostgreSQL 16** | Local: Postgres qua Docker chỉ-DB hoặc native |
| Auth | **Auth.js (NextAuth v5)** — Google + GitHub OAuth + Dev Credentials | Xem §8 |
| Validation | **Zod** (dùng chung FE/BE + validate nội dung) | Nguồn sự thật schema |
| AI | **Abstraction đa provider** (Claude/Gemini/OpenAI) + fallback rule-based | Xem §7 |
| Test | **Vitest** (unit) + **Testing Library** (component) + **Playwright** (E2E) | |
| Lint/format | **ESLint** + **Prettier** + **TypeScript** | `npm run check` gộp |
| Package manager | **npm** | Có sẵn trong môi trường |
| Deploy | **Docker** (multi-stage) + docker-compose | Chỉ cho release, không local dev |

**Node:** v23 (dev). Docker image dùng Node 22 LTS.

---

## 3. Cấu trúc thư mục

```
qe-learner/
├── src/
│   ├── app/                      # Next.js App Router
│   │   ├── (marketing)/          # Landing, about (public)
│   │   ├── (game)/               # Trải nghiệm học (auth)
│   │   │   ├── map/              # Bản đồ hành tinh
│   │   │   ├── planet/[slug]/    # Trang 1 hành tinh (levels)
│   │   │   └── module/[id]/      # Player 1 module (chuỗi activity)
│   │   ├── api/                  # Route handlers (progress, grade, ai)
│   │   └── auth/                 # Trang đăng nhập
│   ├── components/
│   │   ├── ui/                   # shadcn primitives
│   │   ├── game/                 # Map, PlanetNode, XPBar, BadgeCard...
│   │   └── activities/           # 1 component / loại activity (§5.3)
│   ├── lib/
│   │   ├── ai/                   # Abstraction đa provider (§7)
│   │   ├── grading/              # Auto-grader rule-based + rubric (§6.4)
│   │   ├── game/                 # XP/badge/unlock engine (§6)
│   │   ├── db/                   # Prisma client
│   │   └── auth/                 # Auth.js config
│   ├── content/                  # Nội dung curriculum (data, §5)
│   │   └── planets/planet-1/...  # module JSON/MDX theo schema
│   └── schemas/                  # Zod schemas (content, api)
├── prisma/schema.prisma
├── tests/e2e/                    # Playwright
├── scripts/                      # Tự động hoá (§WORKFLOW.md)
├── docs/                         # DESIGN, PLAN, WORKFLOW, lessons, analysis
├── .github/workflows/            # CI + release
└── Dockerfile, docker-compose.yml
```

---

## 4. Mô hình dữ liệu (Prisma)

Nội dung curriculum (planet/level/module/activity) là **static content trong `src/content`** (versioned, dễ review) — DB chỉ lưu **người dùng & tiến độ**. Điều này giúp content do `qe-content` tạo được review qua PR, và giảm tải DB.

```prisma
// Người dùng & Auth (Auth.js chuẩn)
model User {
  id            String   @id @default(cuid())
  name          String?
  email         String?  @unique
  image         String?
  track         Track?   // A hoặc B, chọn khi onboarding
  xp            Int      @default(0)
  createdAt     DateTime @default(now())
  accounts      Account[]
  sessions      Session[]
  progress      ModuleProgress[]
  activityRuns  ActivityRun[]
  badges        UserBadge[]
  checkpoints   CheckpointResult[]
}
enum Track { A B }

model Account { /* Auth.js standard */ }
model Session { /* Auth.js standard */ }
model VerificationToken { /* Auth.js standard */ }

// Tiến độ theo module (moduleId trỏ tới content static)
model ModuleProgress {
  id          String   @id @default(cuid())
  userId      String
  moduleId    String            // vd "1.2.1"
  status      ProgressStatus @default(LOCKED)
  xpEarned    Int      @default(0)
  startedAt   DateTime?
  completedAt DateTime?
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([userId, moduleId])
  @@index([userId])
}
enum ProgressStatus { LOCKED AVAILABLE IN_PROGRESS COMPLETED }

// Kết quả từng activity (quiz/exercise) — để chấm, retry, lưu bài nộp
model ActivityRun {
  id          String   @id @default(cuid())
  userId      String
  moduleId    String
  activityId  String
  attempt     Int      @default(1)
  score       Int                  // 0..100
  passed      Boolean
  payload     Json                 // câu trả lời của user
  feedback    Json?                // kết quả chấm (rule/AI)
  createdAt   DateTime @default(now())
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@index([userId, moduleId])
}

// Huy hiệu
model UserBadge {
  id        String   @id @default(cuid())
  userId    String
  badgeId   String              // trỏ content
  earnedAt  DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([userId, badgeId])
}

// Checkpoint nền tảng (cổng khóa Track A)
model CheckpointResult {
  id           String   @id @default(cuid())
  userId       String
  checkpointId String
  passed       Boolean
  score        Int
  createdAt    DateTime @default(now())
  user         User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([userId, checkpointId])
}
```

---

## 5. Mô hình nội dung (Content model)

### 5.1 Phân cấp
`Planet → Level → Module → Activity[]`. Mỗi Module theo tinh thần **MODULE-TEMPLATE 6 phần** của repo gốc (mục tiêu → vì sao/khi nào → lý thuyết ngắn → hands-on → checklist → capstone), nhưng render thành **chuỗi activity tương tác** thay vì văn bản tuyến tính.

### 5.2 Zod schema (rút gọn — chi tiết trong `src/schemas/content.ts`)
```ts
Planet   { id, slug, order, title, subtitle, theme, badge, levels: Level[] }
Level    { id, order, title, objective, modules: Module[] }
Module   { id, order, title, track: 'A'|'B'|'both',
           objective: string[],           // "Sau bài này tôi có thể..."
           whenAI?: string,                // phần 2 template (Track A)
           theory: MdxRef,                 // lý thuyết ngắn
           activities: Activity[],
           checkpointId?: string,          // nếu là module AI cần gate
           xp: number, badgeId?: string }
Activity = discriminated union theo `type` (§5.3), mỗi cái có:
           { id, type, title, xp, prompt, ...payload, grading }
```

### 5.3 Các loại Activity (Phase 1 → Hành tinh 1)
Ưu tiên **P1a** (làm trước để có hành trình chạy được) → **P1b** (bổ sung sau trong Hành tinh 1).

| type | Mô tả | Module dùng | Ưu tiên |
|---|---|---|---|
| `reading` | Micro-lesson MDX (story/lý thuyết) có hiệu ứng | 1.1.1, mọi theory | P1a |
| `quiz-mcq` | Trắc nghiệm 1/nhiều đáp án + giải thích | 1.1.3, khắp nơi | P1a |
| `flashcard` | Lật thẻ học nguyên tắc | 1.1.3 | P1a |
| `quiz-match` | Ghép đôi (nguyên tắc ↔ định nghĩa) | 1.1.3 | P1a |
| `order-dnd` | Kéo-thả sắp thứ tự (timeline SDLC, bug lifecycle) | 1.1.2, 1.3.3 | P1a |
| `ep-partition` | Cho domain → phân vùng tương đương (chọn/nhóm giá trị) | 1.2.1 | P1a |
| `bva-boundary` | Tìm giá trị biên (nhập/chọn min-1,min,max,max+1) | 1.2.2 | P1a |
| `decision-table` | Điền bảng quyết định (điều kiện→hành động) | 1.2.3 | P1b |
| `state-diagram` | Nối trạng thái/chuyển tiếp (ATM) | 1.2.4 | P1b |
| `pyramid-builder` | Kéo phân bổ test vào tầng kim tự tháp | 1.1.4 | P1b |
| `case-study` | Đọc requirement → chọn/đánh dấu mâu thuẫn | 1.1.5, 1.2.5 | P1b |
| `testcase-writer` | Viết test case theo template → chấm rubric | 1.3.1, 1.2.5 | P1b |
| `bug-report` | Điền bug report theo cấu trúc chuẩn → chấm | 1.3.4 | P1b |
| `roleplay-ai` | Đối thoại với "dev ảo" (AI) trình bày bug | 1.3.5 | P1b (cần AI) |

> Nguyên tắc: mỗi activity là 1 component độc lập nhận `payload` + emit `answer`; engine chấm tách rời (§6.4). Thêm loại mới = thêm 1 entry union + 1 component + 1 grader.

---

## 6. Cơ chế Game (Game engine — `src/lib/game`)

### 6.1 XP (theo bảng mục 7 tài liệu gốc)
Xem bài học +20 (tối đa 5 lần) · quiz đúng +30 · nộp thực hành +50..150 · hoàn thành module +100 · hoàn thành Level +1000 + huy hiệu · Capstone +2000.

**Chính sách retry (xác nhận 2026-07-04)**: mọi activity cho làm lại không giới hạn (khuyến khích ôn tập), nhưng XP chỉ cộng cho **lần đầu tiên đạt pass** — idempotent theo: activity đó chưa từng có `ActivityRun.passed=true` trước đó cho `(userId, moduleId, activityId)`. Mỗi lần thử (kể cả sau khi đã pass) vẫn tạo `ActivityRun` mới (`attempt` tăng dần) để tracking/ôn tập, nhưng không cộng thêm `User.xp`/`ModuleProgress.xpEarned`.

### 6.2 Mở khóa (unlock) & Checkpoint
- Module `AVAILABLE` khi module trước trong level `COMPLETED` (module đầu level mở khi level mở; level mở khi level trước xong).
- **Track A/B không khoá nội dung** (xác nhận 2026-07-04) — `User.track` chỉ là gợi ý thứ tự hiển thị/đề xuất lộ trình học, đổi tự do trong Settings bất kỳ lúc nào, không ảnh hưởng `ProgressStatus`.
- **Checkpoint**: module có `checkpointId` (thường là module Track A / Hành tinh 2 trở đi) chỉ chuyển `AVAILABLE`→cho làm khi `CheckpointResult.passed = true`. Nếu chưa → hiện **Foundation Alert** (pop-up) buộc làm quiz nền tảng / học bù module tương ứng. Đây là killer feature "không bị AI dắt mũi" — cơ chế khoá nội dung DUY NHẤT, độc lập với track đã chọn.
- Engine mở khóa là **pure function** `computeUnlockState(userProgress, contentGraph)` → dễ unit test.

### 6.5 Bản đồ hành tinh (6 node hiển thị từ đầu)
Bản đồ luôn render đủ 6 node hành tinh (đúng tinh thần lộ trình lớn của tài liệu gốc), kể cả khi hành tinh đó chưa có nội dung thật. Hành tinh chưa có content (Hành tinh 2-6 ở Phase 1) hiển thị ở trạng thái `COMING_SOON`: mờ/xám, nhãn "Sắp ra mắt", không điều hướng được khi click. Trạng thái hành tinh suy ra từ việc `content/planets/<slug>` có tồn tại + có level nào không, không cần thêm cột DB riêng.

### 6.3 Badge
Badge định nghĩa trong content (điều kiện: hoàn thành level/planet/đặc biệt). `evaluateBadges(state)` chạy sau mỗi lần cập nhật tiến độ → cấp `UserBadge` mới (idempotent).

### 6.4 Auto-grader (`src/lib/grading`)
Mỗi activity có field `grading`:
- **rule-based** (mặc định, không cần AI): so đáp án (mcq/match/order/ep/bva/decision-table/state), tính score 0..100, sinh feedback + giải thích. **Là fallback bắt buộc.**
- **rubric-AI** (cho `testcase-writer`, `bug-report`, `roleplay-ai`): gọi AI abstraction chấm theo rubric có cấu trúc; nếu không có API key → fallback checklist tự đánh giá (theo mô hình AI-pre-grading của repo gốc) + heuristic (độ dài, có đủ mục bắt buộc...).

---

## 7. AI Abstraction Layer (`src/lib/ai`)

```ts
interface AIProvider {
  id: 'claude' | 'gemini' | 'openai'
  complete(req: { system?: string; messages: Msg[]; json?: ZodSchema }): Promise<Result>
}
```
- Chọn provider theo ENV (`AI_PROVIDER`, `ANTHROPIC_API_KEY`/`GEMINI_API_KEY`/`OPENAI_API_KEY`). Model là **config** (`*_MODEL` env), không hard-code (bài học từ `building-test-tools-with-api`).
- Mặc định Claude (`claude-sonnet-5` cho chấm, có thể cấu hình). Có timeout, retry backoff, đọc token usage, validate output bằng Zod.
- **Fallback**: nếu không có key nào → `NullProvider` trả về kết quả rule-based/heuristic + thông báo "AI mentor offline". App **luôn chạy được miễn phí** — quan trọng cho mã nguồn mở.
- Không log key; input người dùng được nhắc "không dán dữ liệu thật/PII" (bài học repo gốc).

---

## 8. Auth (`src/lib/auth`)
- **Auth.js (NextAuth v5)** với **Google** + **GitHub** OAuth (yêu cầu người dùng chốt).
- **Dev fallback**: Credentials provider "Dev login" chỉ bật khi `NODE_ENV !== 'production'` (hoặc `ENABLE_DEV_LOGIN=1`) → contributor clone repo chạy thử **không cần đăng ký OAuth app**. Ghi rõ trong README.
- **Hardening dev-login (2026-07-04, sau QA độc lập — xem lesson "ENABLE_DEV_LOGIN mặc định '1' ... = cửa hậu chiếm tài khoản"):**
  - `.env.example` mặc định `ENABLE_DEV_LOGIN=""` (tắt/opt-in) — KHÔNG bao giờ ship "bật sẵn" trong file mẫu, vì Next.js standalone copy `.env` build-time vào `.next/standalone/.env` và load lúc runtime (mọi deployment tái dùng `.env` mẫu sẽ vô tình bật cửa hậu).
  - Nếu `NODE_ENV === 'production'` mà dev-login vẫn được bật (`ENABLE_DEV_LOGIN=1`), `src/lib/auth/index.ts` log 1 banner cảnh báo bảo mật to (`console.error`, không thể bỏ sót trong log khởi động) — không chặn boot (một số demo/staging có kiểm soát cố tình cần dev-login), chỉ đảm bảo không ai deploy nhầm mà không biết.
  - `authorize()` (tách thành `authorizeDevLogin` trong `src/lib/auth/dev-login.ts` để unit test trực tiếp, không cần dựng NextAuth) **không còn `upsert` vô điều kiện**: trước khi tạo/đăng nhập, kiểm tra user đã tồn tại theo email — nếu user đó **đã có ít nhất 1 OAuth `Account` liên kết** (Google/GitHub thật), TỪ CHỐI (`return null`) thay vì đăng nhập vào tài khoản thật đó. Dev-login chỉ được tạo/tái dùng tài khoản throwaway chưa từng liên kết OAuth — không thể "chiếm" tài khoản thật bằng cách gõ đúng email.
- **Session strategy: JWT (không phải "database")** — quyết định điều chỉnh 2026-07-04. Auth.js v5 không hỗ trợ session strategy "database" khi có Credentials provider trong danh sách (bắt buộc "jwt" toàn app). Vì Dev-login (Credentials) là yêu cầu cứng (§WORKFLOW — chạy được không cần OAuth), chấp nhận JWT session; PrismaAdapter vẫn dùng để persist User/Account (OAuth linking, liên kết nhiều provider), nhưng bảng `Session` không được ghi. Xem lesson tương ứng trong `LESSONS-LEARNED.md`.
- `trustHost: true` trong config Auth.js — cần thiết để tránh lỗi `UntrustedHost` khi self-host/Docker trên port không chuẩn. **KHÔNG đủ** để redirect sau đăng nhập dùng đúng domain thật — bắt buộc set thêm biến môi trường `AUTH_URL` bằng URL công khai thật của deployment (xem lesson `trustHost`/`0.0.0.0`, resolved 2026-07-11, `LESSONS-LEARNED.md`). `.env.example` đã có `AUTH_URL` với hướng dẫn.
- Middleware bảo vệ nhóm route `(game)`.
- Onboarding lần đầu: chọn Track A/B (lưu `User.track`).

### Forced-logout/ban dưới session JWT-only (tài liệu hoá, 2026-07-11)
Vì session dùng chiến lược **JWT** (không phải "database" — xem lý do ở trên), **không có row `Session` nào trong DB để xoá** nhằm thu hồi (revoke) phiên đăng nhập của 1 user — khác với session kiểu database, nơi xoá row là đủ để buộc đăng xuất ngay lập tức. Với JWT, token đã phát hành cho client tự chứa đủ thông tin (`session.user.id`) và tự hợp lệ cho tới khi hết hạn (`maxAge` mặc định Auth.js — 30 ngày), bất kể phía server có muốn thu hồi hay không.

**Cơ chế forced-logout/ban thực tế cho JWT session (chưa cần implement ở Phase 1-4, ghi lại để Phase 6+/vận hành thật biết cách làm đúng khi cần):**
- **Ban tài khoản:** thêm field `User.bannedAt: DateTime?` (chưa có trong schema — cần migration khi implement). Mọi route bảo vệ (middleware hoặc route handler) sau khi lấy `session.user.id` phải **query lại DB** kiểm tra `bannedAt === null` trước khi cho qua — đây LÀ ĐIỂM MẤU CHỐT: JWT tự nó không "biết" user đã bị ban sau khi token được phát hành, phải kiểm tra DB mỗi request (hoặc cache ngắn hạn) chứ không thể tin JWT claim một mình.
- **Forced-logout tức thì (đổi mật khẩu, nghi ngờ chiếm tài khoản...):** cách đúng với JWT là thêm 1 "epoch"/"version" field trên `User` (vd `User.sessionVersion: Int`), nhúng giá trị đó vào JWT claim lúc phát hành (callback `jwt()` của Auth.js), rồi so sánh với giá trị hiện tại trong DB ở callback `session()` — nếu lệch (vì đã tăng `sessionVersion` để "vô hiệu hoá" mọi token cũ), coi như phiên không hợp lệ (trả `session: null` hoặc tự xoá cookie). Đây là pattern chuẩn cộng đồng Auth.js dùng khi cần "revoke" dưới JWT-only.
- **Chưa implement 2 cơ chế trên** — Phase 1-4 không có yêu cầu ban/forced-logout. Ghi lại rõ ràng ở đây để bất kỳ ai cần thêm tính năng này sau (vd khi có report vi phạm cộng đồng ở Hành Tinh 2+ nhiều người dùng hơn) biết đúng cách làm dưới kiến trúc JWT hiện tại, tránh loay hoay tìm cách "xoá session" không tồn tại.

### ⚠️ Lưu ý triển khai: `output: 'standalone'` + middleware
`next start` chạy cùng `output: 'standalone'` khiến middleware **âm thầm không chạy** (route được bảo vệ trả 200 thay vì redirect). Khi cần chạy server ở chế độ standalone (E2E, kiểm thử thủ công, production-like), phải: build → copy `public/` + `.next/static/` vào `.next/standalone/` → chạy `node .next/standalone/server.js` (xem `scripts/e2e-serve.sh`). Không dùng `next start` để kiểm thử hành vi middleware khi `output: 'standalone'` đang bật.

---

## 9. Design system & UX (định hướng "bắt mắt, cuốn hút")

> ⚠️ **ĐÃ THAY THẾ bởi §60 (2026-08-15)** — theo yêu cầu người dùng, theme đổi sang
> hệ "board" của sde-learner (dark-only, không còn nền sao/light mode). Mục này giữ
> lại để hiểu bối cảnh các quyết định cũ; **layout** bản đồ 6 hành tinh mô tả ở đây
> vẫn còn hiệu lực nguyên vẹn.
- **Chủ đề vũ trụ/hành tinh**: nền gradient tối + sao, mỗi hành tinh 1 tông màu (accent theme). Bản đồ = các node hành tinh nối bằng đường quỹ đạo; hover/enter có hiệu ứng Framer Motion (parallax, glow).
- **Phản hồi tức thì & tưởng thưởng**: animation cộng XP, confetti khi hoàn thành, badge "bay vào" bộ sưu tập, thanh XP + streak.
- **Accessibility là tiêu chí** (đây là app dạy QE): keyboard nav đầy đủ, focus ring, `prefers-reduced-motion` tôn trọng, contrast AA, semantic HTML. QA sẽ chấm a11y.
- Responsive mobile-first. Dark mode mặc định (theme vũ trụ), có light mode.
- Tôn trọng `prefers-reduced-motion`: tắt hiệu ứng nặng.

---

## 10. Chiến lược kiểm thử (bám WORKFLOW.md)
- **Unit (Vitest)**: game engine (unlock/xp/badge — pure functions), graders, AI abstraction (mock provider), zod schemas, content validation.
- **Component (Testing Library)**: mỗi activity component (render + tương tác + emit answer đúng).
- **E2E (Playwright)**: luồng chính — đăng nhập dev → chọn track → vào map → làm 1 module đủ activity → nhận XP/badge → checkpoint khóa/mở. Chạy fail-then-pass theo triết lý repo gốc.
- **Content tests**: `scripts/validate-content.mjs` validate mọi module theo Zod trong CI.
- Cổng: `qe-dev` (unit) → `qe-qa` (độc lập + e2e + a11y) → main tự đối chiếu yêu cầu gốc & approve (xem WORKFLOW.md §1 — không còn cổng `qe-pm` bắt buộc).

---

## 11. Docker, CI/CD, Release
- **Local — app**: mặc định khuyến khích chạy native (`npm run dev`) để có dev loop nhanh nhất. Nhưng nếu môi trường host xung đột (vd Node host khác version image, thiếu build tool cho native deps), có stage `dev` trong `Dockerfile` + service `app` trong `docker-compose.yml` để chạy app hoàn toàn trong container (hot-reload qua bind mount, `node_modules`/`​.next` dùng named volume riêng để không bị đè bởi bind mount từ host — quan trọng vì Prisma engine binary phụ thuộc platform). Dùng: `docker compose up app` (tự kéo theo `db`).
- **Local — db**: Postgres qua `docker compose up -d db` (chỉ DB) hoặc Postgres native. `.env.example` cung cấp sẵn.
- **CI (`.github/workflows/ci.yml`)**: mọi PR/push → install → `npm run check` (typecheck+lint+unit) → build → Playwright e2e (Postgres service) → validate-content. Chặn merge nếu đỏ.
- **Release (`.github/workflows/release.yml`)**: tag `v*` → build Docker multi-stage (stage `runner`) → push GHCR → (tùy chọn) deploy. Semantic version.
- **Dockerfile**: stage `dev` (local dev tiện dụng, xem trên) + multi-stage production (deps → build → runner Node 22 slim, `output: 'standalone'`), chạy migrate lúc khởi động.

---

## 12. Nguồn nội dung Hành tinh 1
Repo gốc **chủ yếu phục vụ Hành tinh 2** (8 skill AI). Hành tinh 1 (classical QE) **phần lớn là NEW** — `qe-content` soạn theo chuẩn ISTQB, tái sử dụng các bảng dùng chung được (7 coverage dimensions, risk matrix, bug report template, test-case format — xem analysis §8 Q1–Q11). Mọi nội dung QE phải chính xác chuẩn ngành, có đáp án + giải thích.

---

## 13. Module Player & Activity Components P1a (thiết kế chi tiết, 2026-07-08)

Bổ sung §5.3/§6.4 — chốt trước khi implement (Module Player gộp cùng đợt với 7 activity component P1a, theo quyết định người dùng 2026-07-08: làm chung 1 đợt thay vì tách Phase 1/Phase 2).

### 13.1 Grading engine (`src/lib/grading`)
- `gradeActivity(activity: Activity, answer: unknown): { score: number; passed: boolean; feedback: unknown }` — hàm dispatch **pure**, chọn grader theo `activity.type` (registry, giống pattern `ActivitySchema` discriminated union). Mỗi loại 1 file riêng (`reading.ts`, `quiz-mcq.ts`, ...), dễ unit test độc lập.
- **Chạy Ở CLIENT** (Module Player gọi `gradeActivity` ngay khi user submit, để hiển thị feedback tức thì) rồi gửi `score`/`passed` đã tính lên `POST /api/progress/activity-run` — **giữ nguyên contract API hiện có** (xác nhận với người dùng 2026-07-08: KHÔNG chuyển chấm điểm sang server ở lần này, chấp nhận rủi ro client có thể tự gửi request giả; cân nhắc lại nếu sau này cần chống gian lận chặt hơn).
- `passed = score >= activity.grading.passingScore` (mặc định 70) cho mọi loại — trừ `reading`/`flashcard` (không có "điểm sai", coi là hoàn thành thì luôn `score=100, passed=true`).

### 13.2 Answer shape + luật chấm mỗi loại (P1a)
| type | Answer (client gửi vào `gradeActivity`) | Luật chấm |
|---|---|---|
| `reading` | `{ acknowledged: true }` (user cuộn hết/bấm "Đã đọc xong") | Luôn `score=100, passed=true` |
| `quiz-mcq` | `{ selectedOptionIds: string[] }` | So khớp **chính xác tập hợp** `options[].id` có `correct=true`; đúng hết → 100, sai/thiếu → 0 |
| `flashcard` | `{ viewedCardIds: string[] }` | `passed = true` khi đã lật xem đủ **mọi** `cards[].id` (không có "sai") |
| `quiz-match` | `{ matches: Array<{ leftId: string; rightId: string }> }` | % cặp đúng (`leftId` khớp đúng `rightId` của cùng `pairs[]` entry) trên tổng số `pairs.length` |
| `order-dnd` | `{ orderedIds: string[] }` | % vị trí đúng so với thứ tự khai báo trong `items[]` (đã ghi rõ trong schema: thứ tự đúng = thứ tự khai báo) |
| `ep-partition` | `{ assignments: Array<{ valueId: string; partitionId: string }> }` | % `valueId` được gán đúng `partitionId` theo `values[].partitionId` |
| `bva-boundary` | `{ classifications: Array<{ pointId: string; markedValid: boolean }> }` | % điểm được phân loại đúng `valid` so với `boundaryPoints[].valid` (bài tập là phân loại từng giá trị biên hợp lệ/không hợp lệ, KHÔNG phải chọn điểm để test) |

Mọi luật "%" dùng `Math.round(correctCount / totalCount * 100)`, so với `passingScore` để ra `passed`.

### 13.3 Yêu cầu Accessibility bắt buộc cho activity component (§9 áp dụng cụ thể)
- **Không được có tương tác chỉ-bằng-chuột/drag-only.** `order-dnd`, `quiz-match`, `ep-partition` phải có đường tương tác thay thế vận hành đầy đủ bằng bàn phím (vd: chọn phần tử bằng `Tab`/`Enter` rồi dùng nút "▲/▼ di chuyển" cho `order-dnd`; `<select>`/radiogroup gán cặp cho `quiz-match`/`ep-partition` thay vì chỉ kéo-thả giữa 2 cột). Có thể **có thêm** drag-and-drop bằng chuột như một cách tương tác bổ sung, nhưng không được là cách DUY NHẤT.
- Mọi activity phải có `focus-visible` ring, label/`aria-*` đúng ngữ nghĩa, và test bằng axe (như QA đã làm ở cụm UI trước) không có violation `wcag2a`/`wcag2aa`.

### 13.4 Module Player (`src/app/(game)/module/[id]/page.tsx` + client component)
- **Server**: `page.tsx` lấy session (đã có middleware bảo vệ `(game)`), load `ModuleProgress`+`CheckpointResult` của user, `computeUnlockState` — nếu module không thuộc `{AVAILABLE, IN_PROGRESS, COMPLETED}` → hiển thị màn "bị khoá" (không phải 403 cứng như API, đây là trang UI) kèm lý do (Foundation Alert nếu do checkpoint) và link quay lại trang Planet. Nếu module không tồn tại → `notFound()`.
- **Client** (`ModulePlayerClient`): state máy tuần tự qua `module.activities[]` — index hiện tại, map kết quả đã nộp. Mỗi activity render qua `ActivityRenderer` (registry dispatch theo `type`, giống `gradeActivity`) nhận `activity` + `onSubmit(answer)`.
- Luồng 1 activity: user tương tác → submit → `gradeActivity()` (client) → hiển thị feedback (đúng/sai + giải thích nếu có) → đồng thời `POST /api/progress/activity-run` (giữ nguyên contract, gửi kèm `payload: answer`, `feedback`) → cập nhật XP hiển thị theo response → nút "Tiếp tục" sang activity kế (activity đã pass trước đó khi quay lại module vẫn cho làm lại theo đúng chính sách retry §6.1, không tự động skip).
- Thanh tiến độ: `activity đã qua / tổng số activity` (tính "đã qua" = đã từng nộp, không nhất thiết phải pass — tương tự cách "attempt" hoạt động, để không chặn user muốn xem hết rồi quay lại).
- Màn tổng kết (sau activity cuối): tổng XP nhận được **trong phiên chơi này** (cộng dồn `xpAwarded` từng response — sẽ là 0 với activity đã pass từ trước, đúng idempotent), badge mới nhận (`newlyEarnedBadges` từ response cuối), hiệu ứng **confetti** khi mọi activity của module đã `passed` (module chuyển `COMPLETED`) — tôn trọng `prefers-reduced-motion` (tắt hẳn animation confetti, chỉ hiện thông báo tĩnh chúc mừng nếu user bật reduced-motion, theo đúng §9). Không cần thêm dependency nặng — hiệu ứng đơn giản bằng Framer Motion (đã có sẵn trong stack) là đủ, không bắt buộc cài `canvas-confetti`.
- Link "Tiếp tục" ở màn tổng kết quay lại trang Planet chứa module đó.

### 13.5 Content fixture
`src/content/__fixtures__/dev-content-graph.ts` hiện chỉ có `quiz-mcq` fixture (`fixtureQuizActivity`). Cần bổ sung fixture cho đủ 7 loại P1a (ít nhất 1 module fixture mới chứa cả 7 loại, để Module Player + mọi activity component có dữ liệu thật để chạy/test/e2e) — không phải nội dung QE thật (đó là việc của `qe-content`, Phase 2), chỉ là dữ liệu giả lập đúng schema.

---

## 14. Nhật ký quyết định (Decision log)
- 2026-07-08 (xác nhận với người dùng): Module Player + toàn bộ 7 activity component P1a làm **chung 1 đợt** (không tách Module Player khung-rỗng sang riêng, không gộp thêm P1b) — xem §13 chi tiết thiết kế. Giữ nguyên contract `POST /api/progress/activity-run` (client tự chấm bằng `gradeActivity()` rồi gửi `score`/`passed` lên, server KHÔNG chấm lại) — chấp nhận đánh đổi bảo mật để không phá vỡ API đã qua gate DEV→QA→PM trước đó; cân nhắc lại nếu sau này cần chống gian lận XP chặt hơn.
- 2026-07-07: Thêm stage `dev` (Dockerfile) + service `app` (docker-compose.yml) cho local dev — trải nghiệm chạy app native gặp nhiều xung đột/thiếu dependency trên máy host. `npm run dev` native vẫn là lựa chọn mặc định khi môi trường ổn định; container `app` là phương án dự phòng, không thay production Dockerfile.
- 2026-07-04: Chốt Next.js full-stack + Postgres; AI đa provider + fallback; auth OAuth ngay + dev-login fallback; lát cắt đầu = Hành tinh 1 đầy đủ; bản đồ SVG (không Phaser); content static trong repo (không DB).
- 2026-07-04 (Phase 1 UX, xác nhận với người dùng):
  - **Bản đồ**: hiện đủ 6 node hành tinh ngay từ đầu (đúng tinh thần lộ trình lớn trong tài liệu gốc). Hành tinh 2-6 hiển thị mờ/khoá với nhãn "Sắp ra mắt", không bấm vào được cho tới khi có nội dung thật (Phase 6+).
  - **Track A/B**: chỉ là "gợi ý thứ tự hiển thị lộ trình" (`User.track`), KHÔNG khoá nội dung theo track. Đổi được tự do trong Settings bất kỳ lúc nào. Cơ chế khoá nội dung DUY NHẤT là Checkpoint (§6.2) + thứ tự hoàn thành module/level.
  - **Retry activity**: không giới hạn số lần làm lại (khuyến khích ôn tập). XP/badge chỉ cộng cho **lần đầu tiên activity đạt pass** (idempotent theo `ActivityRun` đầu tiên có `passed=true` cho `(userId, moduleId, activityId)`); các lần thử sau vẫn lưu `ActivityRun` (attempt tăng dần) để tracking nhưng không cộng thêm XP.

---

## 15. XP bar, Badge collection, Hồ sơ người dùng (thiết kế, 2026-07-09)

Bổ sung §6.3/§9 — hạng mục còn lại của Phase 1 "Khung game" (PLAN.md), chưa có spec chi tiết trước đây.

### 15.1 Phạm vi
Đọc dữ liệu đã có sẵn từ `GET /api/progress/state` (`xp`, `track`, `moduleStatus`, `badges`, `checkpoints`) — **không cần API đọc mới**. Chỉ thêm UI + 1 phần mở rộng nhỏ cho content schema (badge metadata, §15.2).

### 15.2 Badge metadata (bổ sung content schema)
`Module.badgeId`/`Planet.badge` hiện chỉ là chuỗi ID, không có tên/icon để hiển thị (khớp bảng huy hiệu §7.1 tài liệu gốc — "🏅 Tân binh QA", "🤖 AI Orchestrator"...). Thêm:
- `BadgeDefinitionSchema` (`src/schemas/content.ts`): `{ id: string; name: string; icon: string /* emoji */; description: string }`.
- `getContentGraph()`/content module export thêm `badges: BadgeDefinition[]` (danh sách phẳng, không phân cấp theo planet) — fixture dev thêm vài definition mẫu khớp `badgeId` đang dùng trong `dev-content-graph.ts`.
- Badge id không có definition (chưa author) → fallback hiển thị (tên = id, icon mặc định 🏅) — **không throw**, vì content Phase 2/3 sẽ bổ sung dần.

### 15.3 XP bar
- Thay dòng text "xp · track" hiện tại (`src/app/(game)/map/page.tsx`) bằng component `XpBar` (`src/components/game/xp-bar.tsx`) đặt trong `GameNav` — hiển thị nhất quán ở mọi trang trong `(game)`, không chỉ `/map`.
- "Cấp" hiển thị là suy diễn thuần UI, **không phải khái niệm mới trong data model**: `level = Math.floor(xp / 1000) + 1`, progress bar = `(xp % 1000) / 1000` tới mốc 1000 XP kế tiếp (khớp `LEVEL_COMPLETION_XP=1000` đã có trong `lib/game/xp.ts`). Hàm derive thuần (`computeXpLevelProgress(xp)`), unit test riêng.
- Không đổi `GameNav` layout hiện có (nav links, ThemeToggle, đăng xuất) — chèn `XpBar` giữa logo và nav links.

### 15.4 Hồ sơ người dùng (gộp badge collection)
- Trang mới `/profile` (`src/app/(game)/profile/page.tsx`, server component, cùng pattern bảo vệ route như `/settings`) + thêm link "Hồ sơ" vào `GameNav` (icon `User` từ lucide-react).
- Nội dung: tên/email (từ session), track hiện tại, tổng XP + `XpBar`, lưới toàn bộ badge (dùng `badges: BadgeDefinition[]` làm nguồn danh sách đầy đủ): badge đã có trong `UserBadge` hiện đủ màu + icon; badge chưa có hiện mờ/xám (đúng tinh thần "chưa sẵn sàng" đã dùng cho node COMING_SOON §6.5) — **không** cần ẩn hoàn toàn (để tạo động lực "sưu tập").
- Không tách riêng trang `/badges` — gộp vào `/profile` để giảm số route mới, đúng tinh thần "hồ sơ người dùng" đã ghi trong PLAN.md Phase 1.

### 15.5 Test
- Unit: `computeXpLevelProgress` (pure, boundary 0/999/1000/1999 XP...), badge-definition fallback lookup.
- Component: `XpBar` render đúng số/progress, `/profile` badge grid (earned tô màu vs. locked mờ), `GameNav` vẫn giữ nguyên hành vi cũ (test cũ không được vỡ).
- e2e: mở rộng kịch bản module-player hiện có — sau khi hoàn thành module có `badgeId` fixture, vào `/profile` xác nhận badge đó hiện "đã đạt" (không còn mờ).

## 16. `pyramid-builder` + `case-study` — 2 loại activity P1b được đôn lên sớm (thiết kế, 2026-07-10)

Xác nhận với người dùng 2026-07-10: Level 1.1 module 1.1.4 (Testing Pyramid) và 1.1.5 (Critical Thinking) cần đúng format game đã đặc tả trong `initial-document.md` §4 ("Game xây kim tự tháp" / "Case study: phát hiện mâu thuẫn") — thay vì lùi 2 module này sang Phase 3, build luôn 2 loại activity này ngay (schema Zod đã có sẵn khung tối giản từ Phase 0, xem `src/schemas/content.ts` `PyramidBuilderActivitySchema`/`CaseStudyActivitySchema` — chỉ còn thiếu grader + component + đăng ký registry). Theo đúng vòng đời rút gọn lần 2 (`WORKFLOW.md` §1): DESIGN ngắn (mục này) → `qe-dev` implement + test cơ bản → tự chạy thử → release, không qua `qe-qa`/`qe-pm`.

### 16.1 `pyramid-builder`
Mirror gần như nguyên vẹn pattern `ep-partition` (§13.2) — chỉ đổi tên field cho khớp ngữ nghĩa "tầng kim tự tháp" thay vì "phân vùng":
- Schema (đã có): `tiers: {id,label}[]` (≥2, thứ tự khai báo = thứ tự hiển thị đáy→đỉnh), `items: {id,label,correctTierId}[]` (≥1).
- Answer: `{ assignments: Array<{ itemId: string; tierId: string }> }`.
- Luật chấm: % `itemId` được gán đúng `correctTierId`, `item` thiếu trong `assignments` = chưa gán = tính sai (giống hệt logic `ep-partition`).
- Component: mỗi `item` có 1 `<select>` liệt kê mọi `tiers[]` (đường tương tác chính, khớp §13.3 — không bắt buộc kéo-thả). Có thể hiển thị thêm 1 dải hình kim tự tháp thuần trang trí (CSS, không tương tác) phía trên để gợi hình trực quan tầng nào rộng/hẹp — không ảnh hưởng chấm điểm.

### 16.2 `case-study`
Mirror gần như nguyên vẹn pattern `bva-boundary` (§13.2), thêm bước đọc kịch bản trước (giống `reading`):
- Schema (đã có): `scenario: MdxRef` (kịch bản/case study), `issues: {id,text,isConflict:boolean}[]` (≥1 — mỗi câu là 1 phát biểu/yêu cầu trong kịch bản, có thể là mâu thuẫn thật hoặc không).
- Answer: `{ classifications: Array<{ issueId: string; markedConflict: boolean }> }`.
- Luật chấm: % `issue` được phân loại đúng `isConflict` — giống hệt logic `bva-boundary` (phân loại từng phát biểu là mâu thuẫn/không, KHÔNG phải chọn phát biểu để "báo cáo").
- Component: hiển thị `scenario` (giống khối MDX của `reading`) rồi 1 `fieldset`/radiogroup 2 lựa chọn ("Mâu thuẫn" / "Không mâu thuẫn") cho mỗi `issue` — tái dùng nguyên mẫu radio-native của `BvaBoundaryActivity` (roving-tabindex miễn phí từ browser, đã qua axe scan trước đó).

### 16.3 Registry
Cả 2 loại: bỏ khỏi danh sách "throw — P1b/Phase 3-4 scope" trong `gradeActivity` (`src/lib/grading/index.ts`) + thêm case thật; đăng ký component vào `ActivityRenderer` (`src/components/activities/activity-renderer.tsx`). Test cơ bản (không cần phủ hết edge-case theo quy tắc rút gọn): mỗi grader ≥1 test đúng-hết/sai-hết/1-phần/malformed-input; mỗi component ≥1 test render + tương tác bàn phím + emit đúng answer shape.

## 17. Content loader thật — nối `getContentGraph()` vào `src/content/planets/` (thiết kế, 2026-07-10)

Xác nhận với người dùng 2026-07-10: nối loader thật NGAY (không chờ Phase 5) để nội dung Level 1.1/1.2 sắp soạn xem/chạy thử được thật trong app, thay vì chỉ validate schema suông.

### 17.1 Quy ước file trên đĩa (đã có sẵn từ Phase 0 qua `scripts/new-module.mjs`, nay mới thật sự dùng)
```
src/content/planets/<planet-slug>/planet.json                          -> PlanetMetaSchema
src/content/planets/<planet-slug>/level-<level-id>/level.json          -> LevelMetaSchema
src/content/planets/<planet-slug>/level-<level-id>/module-<id>.json    -> ModuleSchema (đầy đủ, có activities[])
src/content/badges.json (tuỳ chọn, phẳng)                              -> BadgeDefinitionSchema[]
```
`PlanetMetaSchema`/`LevelMetaSchema` (`src/schemas/content.ts`) = `PlanetSchema`/`LevelSchema` bỏ field `levels`/`modules` (dùng `.omit()`) — file trên đĩa chỉ chứa metadata riêng, KHÔNG lồng nested array (khác với fixture `dev-content-graph.ts`, vốn là 1 object Planet đầy đủ viết tay cho test).

### 17.2 Loader (`src/lib/content/loader.ts`)
`loadContentGraphFromDir(rootDir)`: đọc từng thư mục con = 1 planet → `planet.json` + mọi thư mục `level-*` bên trong (mỗi thư mục = 1 level: `level.json` + mọi file `module-*.json`) → ghép thành `Planet[]` lồng nhau đúng shape cũ, sort theo `order` ở mọi cấp. **Fail loud**: file tồn tại nhưng sai schema → `throw` ngay (đây là content do người soạn, không phải input user — lỗi phải bắt ngay, không được âm thầm rơi về fixture). Thư mục gốc không tồn tại/rỗng → trả `[]` (trạng thái bình thường "chưa soạn gì"), KHÔNG throw. `loadBadgeDefinitionsFromFile` tương tự cho `badges.json` (file không tồn tại → `[]`, badge metadata vốn optional theo §15.2).

### 17.3 Test seam — vì sao không phá bộ e2e/route test cũ
Nhiều test (e2e `map-and-planet.spec.ts`/`module-player.spec.ts`/`qa-module-player-*.spec.ts`, route test `state.test.ts`/`activity-run.test.ts`) khoá cứng vào ID/shape của fixture (`fxa-1-1`, `fxb-1-1`...) ở **order 1/2** — đúng vị trí Hành tinh 1 thật sẽ chiếm khi có nội dung. Giải pháp seam (đã xác nhận với người dùng, phương án "viết lại test", nhưng chọn cách tối giản nhất đạt cùng hiệu quả — 1 biến môi trường thay vì sửa từng file test):
- `CONTENT_SOURCE=fixture` ép `getContentGraph()`/`getBadgeDefinitions()` luôn trả fixture, bất kể đĩa có gì.
- Set global cho **toàn bộ** test run: `vitest.setup.ts` (`process.env.CONTENT_SOURCE = "fixture"`) cho unit/component/route test; `scripts/e2e-serve.sh` (`export CONTENT_SOURCE=fixture`) cho server standalone Playwright dùng.
- Ngoài 2 chỗ đó (dev server thật, production thật): `getContentGraph()` ưu tiên nội dung thật trên đĩa; fallback fixture CHỈ khi `src/content/planets/` chưa có planet nào (chưa soạn gì) — không phải cơ chế "trộn" 2 nguồn theo từng planet.

### 17.4 Bug phát hiện + fix trong lúc tự chạy thử (không chỉ tin `next build` cũ)
`getContentGraph()` giờ import `node:fs` (qua loader) — **2 trang vốn "use client" lại gọi thẳng `getContentGraph()` trong component** (`src/app/(game)/map/page.tsx`, `src/app/(game)/planet/[slug]/planet-page-client.tsx`), việc trước đây vô hại (fixture chỉ là data JS thuần) nay làm `next build` (Turbopack) FAIL thật ("the chunking context does not support external modules: node:fs") vì cố bundle `node:fs` cho client. Fix: tách theo đúng pattern đã có ở `planet/[slug]` — `page.tsx` (server, có sẵn) giờ tự gọi `getContentGraph()`, truyền `planet`/`planets` xuống client component qua props (dữ liệu thuần, serializable). `map/page.tsx` đổi thành server component gọi `getContentGraph()` rồi giao phần hook/query cho `map-page-client.tsx` mới (tách ra, y hệt cấu trúc `planet-page-client.tsx`). `module/[id]/page.tsx` vốn đã là server component nên không cần sửa. Phát hiện lỗi này qua `npm run build` thật (không chỉ `typecheck`/`test` — cả 2 đều xanh trước khi build lộ ra lỗi bundler) — đúng tinh thần lesson "build thành công không chứng minh gì về runtime/bundling" áp dụng ngược lại: typecheck xanh cũng không chứng minh gì về client/server bundle boundary của Next.js.

### 17.5 Verify thật đã chạy (không chỉ tin mock)
- `npm run check` (typecheck/lint/test) + `npm run build` PASS sau fix trên.
- 7 test loader mới (`src/lib/content/__tests__/loader.test.ts`, dùng thư mục tạm `mkdtempSync` + `node:fs` thật, không mock): ghép planet/level/module đúng, sort theo `order`, thư mục gốc không tồn tại → `[]`, module/badges sai schema → throw đúng thông báo.
- `npm run test:e2e -- --workers=1`: **15/15 PASS** sau khi tách server/client — xác nhận seam `CONTENT_SOURCE=fixture` hoạt động đúng qua `scripts/e2e-serve.sh`.
- Chạy tay server standalone thật với `CONTENT_SOURCE` KHÔNG set (đúng môi trường prod/dev thật) khi `src/content/planets/` **chưa tồn tại** (đúng trạng thái hiện tại, chưa soạn gì): dev-login CSRF thật → chọn track → `GET /map` trả **200**, HTML chứa đúng nhãn "[FIXTURE]"/`planet-fixture-alpha` — xác nhận fallback fixture hoạt động đúng khi chưa có nội dung thật, KHÔNG crash. Dọn user test khỏi Postgres thật sau khi verify.

## 18. 4 loại activity P1b còn lại — `decision-table`, `state-diagram`, `testcase-writer`, `bug-report` (thiết kế, 2026-07-10)

Người dùng đã xác nhận (2026-07-10) tự động tiếp tục hết dự án, không cần hỏi lại từng quyết định — các lựa chọn dưới đây là quyết định của main (senior engineer), ghi lại rõ ràng để xem lại sau nếu cần, theo đúng tinh thần "không giả định" (ghi chứ không giấu).

### 18.1 `decision-table`
Schema đã có: `conditions: string[]`, `actions: string[]`, `rules: [{id, conditionValues: boolean[], actionValues: boolean[]}]` — "Điền bảng quyết định" nghĩa là: `conditionValues` mỗi rule đã CHO SẴN (hiển thị read-only), người học phải điền đúng `actionValues` tương ứng.
- Answer: `{ ruleActionValues: Array<{ ruleId: string; actionValues: boolean[] }> }`.
- Luật chấm: so từng **cell** hành động (rule × action index) — `correctCount` = số cell đúng, `totalCount = rules.length × actions.length` (mirror kiểu "%" nhất quán các grader khác, nhưng ở mức cell thay vì mức item).
- Component: bảng HTML thật (`<table>`), mỗi hàng = 1 rule, cột điều kiện hiển thị ✓/✗ tĩnh (không tương tác), cột hành động là checkbox thật cho từng action — bàn phím thao tác tự nhiên (checkbox native).

### 18.2 `state-diagram`
Schema đã có: `states: [{id,label}]`, `correctTransitions: [{from,to,label?}]` — CHỈ liệt kê transition ĐÚNG, không có sẵn danh sách "ứng viên" (đúng+sai) để phân loại như `case-study`/`bva-boundary`. Vì vậy đây là bài "tự xây" chứ không phải "phân loại": người học chọn cặp `from`→`to` qua 2 `<select>` (mirror `ep-partition`) rồi bấm "Thêm chuyển tiếp" để thêm vào danh sách đã xây, có thể xoá bớt trước khi nộp.
- Answer: `{ transitions: Array<{ from: string; to: string }> }` (bỏ `label` — chỉ là chú thích hiển thị, không phải phần đáp án).
- Luật chấm (tự thiết kế, không có tiền lệ y hệt trong §13.2): `matched` = số transition nộp lên trùng khớp (from+to) với `correctTransitions`; `extra` = số transition nộp lên KHÔNG nằm trong `correctTransitions` (đoán bừa/thêm sai). `score = round(100 * max(0, matched - extra) / correctTransitions.length)` — trừ điểm cho đoán bừa để chặn chiến thuật "thêm hết mọi cặp có thể" (khác các grader khác vốn không cần lo gaming vì tập lựa chọn hữu hạn/cố định).
- Component: danh sách state hiển thị tĩnh phía trên (gợi nhớ), 2 `<select>` (from/to) + nút "Thêm", danh sách transition đã thêm (mỗi dòng có nút "Xoá"), nút "Nộp bài" cuối cùng.

### 18.3 `testcase-writer` + `bug-report` — grader tạm rule-based, CHỜ Phase 4 mới có rubric-AI thật
Cả 2 schema đã ghi rõ "chấm rubric (rubric-AI)" — nhưng AI abstraction layer CHƯA tồn tại (Phase 4 riêng). Theo đúng hard rule CLAUDE.md "AI đa provider... fallback rule-based khi thiếu API key": Phase 3 build grader **fallback rule-based tạm thời** (kiểm tra tính đầy đủ cấu trúc — mọi field bắt buộc có nội dung, KHÔNG chấm chất lượng nội dung), Phase 4 sẽ thay bằng rubric-AI thật (không đổi answer shape, chỉ đổi luật chấm bên trong `gradeActivity` khi có `grading.mode === "rubric-ai"` — hiện tại schema cho phép cả `rule` lẫn `rubric-ai` mode, Phase 3 tạm dùng `mode: "rule"` cho 2 loại này trong content thật để không gây hiểu lầm "đã có AI chấm" khi thực ra chưa có).
- `testcase-writer`: answer `{ values: string[] }` (1 giá trị cho mỗi phần tử `template[]`, cùng thứ tự index). Luật tạm: `passed = mọi values[i].trim().length >= 10` (đủ dài để coi là "có viết", không phải chuỗi rỗng/vài ký tự) → `score = round(100 * count(non-trivial) / template.length)`.
- `bug-report`: answer `{ values: string[] }` (1 giá trị cho mỗi phần tử `requiredFields[]`). Luật tạm giống hệt `testcase-writer` (đủ dài ≥10 ký tự).
- Component: cả 2 render 1 `<textarea>` có `<label>` cho mỗi phần tử `template`/`requiredFields`, submit khi mọi ô có nội dung.
- **Giới hạn đã biết (ghi rõ, không giấu):** đây KHÔNG phải chấm chất lượng thật — học viên viết nội dung vô nghĩa nhưng đủ dài vẫn qua. Chấp nhận được cho Phase 3 (chỉ cần luồng UI/lưu trữ hoạt động đúng); PHẢI thay bằng rubric-AI thật trước khi coi 2 loại này là "hoàn thiện" — đã có sẵn trong Phase 4 checklist (`docs/PLAN.md`), không bị rơi rụng.

## 19. Checkpoint engine + Foundation Alert — killer feature (thiết kế, 2026-07-10/11)

`computeUnlockState` (Phase 1) đã đọc `CheckpointResult` để gate module, và UI đã hiện đúng thông điệp Foundation Alert — nhưng KHÔNG có cách nào để người dùng thực sự LÀM checkpoint (chỉ có text tĩnh). Phase 3 xây nốt phần còn thiếu: nội dung quiz + API chấm/lưu + trang làm bài + link thật từ Foundation Alert.

### 19.1 Nội dung Checkpoint quiz — KHÔNG phải Activity
Checkpoint quiz đứng NGOÀI cây Planet→Level→Module→Activity, không đi qua `gradeActivity`/`ActivityRenderer` — nó khoá module theo `module.checkpointId` (string tự do, không phải id trong content graph). Schema mới `CheckpointQuizSchema` (`src/schemas/content.ts`): `{id, title, passingScore, questions: [{id, text, options: [{id,text,correct}]}]}` — trắc nghiệm 1 đáp án/câu, đơn giản hơn `quiz-mcq` (không cần `multiple`/`explanation` — mục tiêu là gate nhanh, không phải dạy).
- File trên đĩa: `src/content/checkpoints/<checkpointId>.json` — 1 file/checkpoint, không lồng trong `planets/`.
- Loader: `loadCheckpointQuizFromFile` (`src/lib/content/loader.ts`) + `getCheckpointQuiz(checkpointId)` (`src/lib/content/index.ts`) — cùng test seam/real-content-first policy như §17 (`CONTENT_SOURCE=fixture` → luôn dùng fixture `cp-fixture-foundation` đã có sẵn trong `dev-content-graph.ts`, khớp `checkpointId` mà `fxa-1-2` đã dùng từ Phase 1). Trả `null` nếu không tìm thấy (route trả 404, không crash).
- **Chưa có checkpoint thật nào gắn vào Hành Tinh 1** (đúng chủ đích — checkpoint gate ENTRY vào Hành Tinh 2, không gate nội bộ Hành Tinh 1; Hành Tinh 2 chưa có nội dung thật, Phase 6+). Chưa author file `checkpoints/*.json` thật — sẽ author khi Hành Tinh 2's module đầu tiên cần checkpointId thật (Phase 6+), không rơi rụng vì hạ tầng đã sẵn sàng, chỉ còn thiếu nội dung.

### 19.2 Chấm điểm — khác `gradeActivity` ở chỗ chấm PHÍA SERVER
`gradeCheckpointQuiz(quiz, selectedOptionIds)` (`src/lib/game/checkpoint.ts`) — pure, % câu đúng so `passingScore`. KHÁC với `gradeActivity` (chấm client, server tin — §14 decision log): checkpoint quiz chấm SERVER-SIDE, vì (a) đây là endpoint DUY NHẤT ghi `CheckpointResult`, không có bản chấm client cần đồng bộ; (b) nội dung quiz vốn đã server-only (`node:fs`) nên không có cách "gửi kèm điểm đã tính" hợp lý từ client mà không lộ đáp án đúng trước khi nộp.

### 19.3 API — `POST /api/checkpoint/[checkpointId]`
`{selectedOptionIds: Record<questionId, optionId>}` → 401 nếu chưa đăng nhập, 404 nếu `checkpointId` không tồn tại, 400 nếu body sai schema → chấm server-side → `prisma.checkpointResult.upsert` (unique `[userId, checkpointId]` đã có sẵn từ Phase 0/1 schema) → trả `{score, passed, correctCount, totalCount}`. Retry không giới hạn (đúng chính sách §6.1) — upsert nên lần nộp sau ghi đè lần trước, không tích luỹ nhiều row.

### 19.4 UI
- `src/app/(game)/checkpoint/[checkpointId]/page.tsx` (server, gọi `getCheckpointQuiz` — không được gọi từ "use client") + `checkpoint-client.tsx` (client: mỗi câu 1 `fieldset`/radiogroup native — mirror `BvaBoundaryActivity`, không có đường chỉ-chuột). Nộp bài xong: PASS hiện link quay lại `/map`; FAIL hiện nút "Làm lại" (reset form, không khoá số lần thử).
- Sau khi nộp (dù pass/fail), `queryClient.invalidateQueries({queryKey:["progress-state"]})` — cùng pattern với `ModulePlayerClient` (§13.4) — để map/planet page lấy đúng trạng thái unlock mới ngay khi quay lại, không cần refresh cứng.
- `ModuleListItem`: Foundation Alert giờ có link thật `Làm checkpoint ngay` → `/checkpoint/[checkpointId]` (nhận `checkpointId` prop từ `planet-page-client.tsx`, vốn đã biết `module.checkpointId`).
- `middleware.ts`: thêm `/checkpoint/:path*` vào matcher bảo vệ route.

### 19.5 Bug phát hiện + fix lúc tự chạy thử thật (không chỉ tin component test)
Component test (mock, không có aria-disabled ancestor thật trong DOM tree bị Playwright actionability-check) PASS bình thường, nhưng **chạy thật qua browser thật (Playwright script tạm) lộ ra**: card module LOCKED bọc trong `<div aria-disabled="true">` — khi module đó vừa checkpoint-gated vừa có link thật `Làm checkpoint ngay` bên trong, Playwright coi link đó "not enabled" (actionability check tôn trọng `aria-disabled` của ancestor) và không click được — đây là dấu hiệu thật của 1 vấn đề a11y (screen reader cũng sẽ hiểu nhầm toàn bộ card "đã tắt" dù có link hoạt động bên trong). Fix: `aria-disabled="true"` chỉ áp cho container khi nó THỰC SỰ không có nội dung tương tác nào (không navigable VÀ không có checkpoint link) — `hasInteractiveContent = isNavigable || (showFoundationAlert && checkpointId có giá trị)`. Đây là ví dụ cụ thể cho lesson "component test mock không bắt được mọi race/DOM-semantics bug thật" — cùng tinh thần các lesson trước, áp dụng cho tầng accessibility lần này.

### 19.6 Verify thật đã chạy
`npm run check` (typecheck/lint/test 498/498) + `npm run build` PASS. Chạy tay server standalone thật (`CONTENT_SOURCE=fixture`, Postgres thật): dev-login → `/planet/planet-fixture-alpha` → `fxa-1-2` LOCKED + Foundation Alert + link `/checkpoint/cp-fixture-foundation` → vào trang, trả lời SAI cả 2 câu → nộp → **"Chưa đạt. Điểm: 0/100"** → bấm "Làm lại" → trả lời ĐÚNG cả 2 câu → nộp → **"Đạt! Điểm: 100/100"** → quay lại planet: `fxa-1-2` không còn Foundation Alert (đổi sang thông điệp chung "Hoàn thành module trước đó để mở khoá" vì `fxa-1-1` chưa COMPLETED trong kịch bản test này — ĐÚNG hành vi, 2 điều kiện khoá độc lập nhau, không phải bug). Kiểm tra Postgres thật: `CheckpointResult` đúng `passed=true, score=100`, upsert ghi đè đúng (không tạo row trùng khi nộp lại). Dọn user test sau khi verify.

## 20. AI Abstraction Layer thật — `src/lib/ai` (implement, 2026-07-11)

Hiện thực hoá khung đã phác thảo ở §7 (Phase 0). `getAiProvider()` là điểm truy cập DUY NHẤT — không nơi nào khác trong app được import trực tiếp `@anthropic-ai/sdk`/`@google/generative-ai`/`openai`.

### 20.1 Interface tối giản — chỉ text, structured output là lớp riêng
`AiProvider.completeText({system?, messages}): Promise<string>` — CHỈ text vào/ra. Không nhét JSON-mode vào interface vì mỗi provider hỗ trợ structured output khác nhau (tool-use/response_format/...); thay vào đó `completeJson<T>(provider, request, zodSchema)` (`src/lib/ai/complete-json.ts`) là 1 lớp DÙNG CHUNG cho mọi provider: yêu cầu model trả JSON qua system instruction, `JSON.parse` + `schema.safeParse`, tự động thử lại ĐÚNG 1 lần (re-prompt kèm lỗi validate) nếu lần đầu không hợp lệ, throw nếu lần 2 cũng fail — caller (rubric grader, §21) bắt buộc phải có fallback riêng cho trường hợp này, không được để model "chấm sai âm thầm".

### 20.2 4 provider
`ClaudeProvider`/`GeminiProvider`/`OpenAiProvider` (đều nhận `client`/`model_` injectable qua constructor cho test — không mock module cả gói SDK) + `NullProvider` (`id:"null"`, luôn trả 1 chuỗi marker cố định, KHÔNG cố giả lập response thật). `getAiProvider()`: đọc `AI_PROVIDER` (mặc định "claude") + key env tương ứng — thiếu key hoặc giá trị `AI_PROVIDER` không hợp lệ → luôn fallback `NullProvider`, KHÔNG throw — đảm bảo app luôn chạy được miễn phí (yêu cầu cứng CLAUDE.md).

### 20.3 Bug môi trường test phát hiện lúc chạy thật (không chỉ đọc code)
Chạy `npm run test` lần đầu sau khi viết `ClaudeProvider`/`OpenAiProvider`: 2 test fail với lỗi SDK thật `"It looks like you're running in a browser-like environment"` — cả 2 SDK tự phát hiện `window` (jsdom cung cấp cho MỌI test file theo config cũ, kể cả file không đụng DOM) và từ chối khởi tạo (cơ chế chống lộ API key ra client bundle — đúng và hữu ích, KHÔNG phải bug của SDK). Fix: KHÔNG set `dangerouslyAllowBrowser:true` (sẽ vô hiệu hoá đúng cơ chế bảo vệ cần giữ) — thay vào đó migrate `vitest.config.ts` sang `test.projects`: `src/lib/ai/**` chạy dưới project riêng `environment:"node"` (đúng thực tế — code này server-only), phần còn lại vẫn `jsdom` như cũ. Phát hiện qua chạy test thật, không phải đọc SDK docs suông.

### 20.4 Giới hạn đã biết
Chỉ `ClaudeProvider` được verify với API call THẬT (xem §21.4 — môi trường dev có sẵn `ANTHROPIC_API_KEY` thật). `GeminiProvider`/`OpenAiProvider` viết đúng theo API docs của từng SDK + test đơn vị với client injectable (mock), nhưng CHƯA có key thật để gọi live — nếu ai bật `AI_PROVIDER=gemini`/`openai` với key thật, nên tự verify lại 1 lần trước khi tin tưởng hoàn toàn (rủi ro nhỏ: field name/shape response có thể lệch so với giả định trong code nếu SDK có phiên bản khác).

## 21. Rubric-AI grading cho `testcase-writer`/`bug-report` (implement, 2026-07-11)

Thay grader tạm rule-based (§18.3) bằng chấm điểm AI thật khi có provider — nhưng vẫn giữ fallback structural cũ khi không có (đồng thời phát hiện + giải quyết 1 xung đột kiến trúc quan trọng khi làm việc này, xem §21.2).

### 21.1 `gradeWithRubricAi` (`src/lib/grading/rubric-ai.ts`) — SERVER-ONLY
Nhận `{prompt, fields, values, rubric?, passingScore}`. Nếu `getAiProvider().id === "null"` → gọi `structuralFallback()` (callback do caller truyền vào — chính là `gradeTestcaseWriter`/`gradeBugReport` cũ) ngay, KHÔNG gọi AI. Nếu có provider thật: build prompt từ `rubric` (nếu content author có ghi — dùng đúng tiêu chí/trọng số đó) hoặc câu hướng dẫn chung "đánh giá tổng thể" (nếu không), gọi `completeJson` với schema `{score:0-100, feedback:string}`. Nếu AI call/parse fail (kể cả sau retry của `completeJson`) → **bắt lỗi, fallback về `structuralFallback()`**, KHÔNG để lỗi lan ra chặn học viên nộp bài — nhưng feedback trả về có `gradingNote` đánh dấu rõ đây là fallback (không giả vờ đó là điểm AI thật).

### 21.2 Xung đột kiến trúc phát hiện khi làm việc này — vì sao KHÔNG thể chấm client-side như mọi activity khác
`gradeActivity()` (mọi activity khác) chạy ĐỒNG BỘ ở CLIENT (§13.1, §14 decision log: server tin điểm client gửi lên). Rubric-AI về bản chất cần gọi AI provider thật — mà API key AI **tuyệt đối không được lộ ra client bundle**. Vậy rubric-AI KHÔNG THỂ dùng lại pattern "chấm client, server tin" — bắt buộc phải có 1 endpoint SERVER MỚI làm việc chấm điểm, rồi client mới POST kết quả đó (tin cậy) lên `activity-run` như cũ.
- `POST /api/grade/rubric-ai` (`src/app/api/grade/rubric-ai/route.ts`): nhận `{moduleId, activityId, values}`, tự tra `getContentGraph()`+`findModuleById` để lấy activity thật (không tin client gửi cả `prompt`/`rubric` — tránh giả mạo tiêu chí chấm), validate đúng type (`testcase-writer`/`bug-report`) + đúng `grading.mode === "rubric-ai"` (400 nếu không), gọi `gradeWithRubricAi`, trả `{score, passed, feedback}`.
- `ModulePlayerClient`: thêm `gradeCurrentActivity()` — nếu `activity.grading.mode === "rubric-ai"` thì `await fetch("/api/grade/rubric-ai")` thay vì gọi `gradeActivity()` đồng bộ; MỌI activity khác (kể cả `testcase-writer`/`bug-report` khi tác giả content chọn `mode:"rule"`) hoàn toàn không đổi hành vi. Sau khi có `{score,passed,feedback}` (từ 1 trong 2 nguồn), luồng POST `activity-run` y hệt cũ — không đổi contract đó.

### 21.3 Nội dung thật đã chuyển sang `rubric-ai`
Module `1.3.1` (testcase-writer) + `1.3.4` (bug-report) đổi `grading.mode` từ `"rule"` → `"rubric-ai"` kèm rubric cụ thể (vd 1.3.1: đủ 4 mục / bước cụ thể có dữ liệu thật / kết quả mong đợi kiểm chứng được / đúng phạm vi happy path — có trọng số). An toàn để đổi ngay (không chờ có key thật mới đổi) vì hành vi KHÔNG-có-key giống hệt hành vi cũ (structural fallback) — chỉ khi triển khai thật với `ANTHROPIC_API_KEY` mới kích hoạt chấm AI thật, không có rủi ro regression cho trường hợp không-có-key.

### 21.4 Verify thật đã chạy — có API key thật trong môi trường (không chỉ mock!)
Phát hiện `ANTHROPIC_API_KEY` thật đã có sẵn trong biến môi trường của máy dev lúc verify (không phải trong `.env`, mà export ở shell/session) — tận dụng để test THẬT với Claude, không chỉ NullProvider fallback:
- Gọi thẳng `POST /api/grade/rubric-ai` cho `1.3.1` với 1 bài làm TỐT (có dữ liệu cụ thể, email/mật khẩu/URL rõ ràng) → **88/100, PASS**, feedback AI thật góp ý hợp lý (đề xuất thêm Precondition). Với 1 bài làm YẾU (chữ "test", "nhap roi bam nut", "no") → **5/100, FAIL**, feedback chỉ đúng từng lỗi cụ thể.
- Gọi cho `1.3.4` (bug-report) với 1 bài làm tốt → **78/100, PASS** — feedback AI **bắt đúng lỗi nhầm lẫn Severity/Priority** (đúng bẫy đã dạy trong theory module đó) dù prompt không yêu cầu kiểm tra riêng điểm này — cho thấy model hiểu đúng ngữ cảnh nghiệp vụ, không chỉ khớp từ khoá.
- Test đầy đủ qua UI thật (không chỉ gọi API trực tiếp): dev-login → fast-forward tiến độ qua 14 module trước (`POST activity-run` trực tiếp, hợp lệ vì client vốn đã được tin cho điểm số theo §14) → `/module/1.3.1` → điền form testcase-writer thật → bấm "Nộp bài" → chờ gọi mạng thật tới Claude → **"Đúng! Điểm: 82/100"** hiện đúng trên UI. Kiểm tra Postgres thật: `ModuleProgress` status=COMPLETED, `xpEarned=130` (= 30 activity + 100 module bonus, đúng công thức). Dọn user test sau khi verify.
- **Kết luận:** rubric-AI grading hoạt động đúng thật sự (không chỉ lý thuyết/mock) — cả đường chấm điểm số lẫn chất lượng phản hồi sư phạm.

## 22. `roleplay-ai` — hoạt động cuối cùng còn thiếu (thiết kế, 2026-07-11)

Đúng phạm vi cuối Phase 4. Schema đã có sẵn từ Phase 0 (`RoleplayAiActivitySchema: {persona, scenario, goals[]}`), giờ implement grader + chat API + component.

### 22.1 Chấm điểm — KHÔNG cần AI, hoàn toàn khác `rubric-ai`
Đây là bài tập luyện kỹ năng "giao tiếp" (§4 tài liệu gốc — "Giao tiếp với Dev, cách trình bày bug để được fix"), không phải bài kiểm tra kiến thức đóng — không có "đáp án đúng" để AI chấm rubric. Theo đúng tinh thần `reading` (§13.2 — hoàn thành = tương tác đủ, không có "sai"): `gradeRoleplayAi(activity, answer)` **pure, đồng bộ** (KHÔNG cần gọi AI để chấm) — `answer: {ended: boolean, messageCount: number}`, `passed = ended === true && messageCount >= 1`, `score = passed ? 100 : 0`. Do KHÔNG cần AI để chấm, hoạt động này vẫn dùng được `gradeActivity()` đồng bộ ở client như mọi loại khác (không cần endpoint riêng như §21.2) — chỉ riêng phần HỘI THOẠI (không phải chấm điểm) mới cần gọi AI.

### 22.2 Chat — cần AI thật, endpoint riêng SERVER-ONLY
`POST /api/roleplay/chat`: nhận `{moduleId, activityId, history: [{role,content}], message}`. Tự tra `getContentGraph()` lấy `persona`/`scenario`/`goals` thật của activity (KHÔNG tin client gửi — tránh prompt injection đổi persona/instruction của "dev ảo"), build system prompt từ 3 field đó + `getAiProvider().completeText({system, messages: [...history, {role:"user",content:message}]})`, trả `{reply}`. Khi không có AI provider (`NullProvider`): `completeText()` tự trả marker "[AI mentor offline...]" — không cần xử lý đặc biệt, hội thoại vẫn "chạy" được (chỉ luôn nhận cùng 1 câu trả lời offline), đúng tinh thần "app luôn chạy được miễn phí" dù trải nghiệm suy giảm rõ ràng (không giả vờ đó là hội thoại thật).

### 22.3 Component
Hiển thị `persona`/`scenario`/`goals` ở đầu (để học viên biết đang nói chuyện với ai, trong tình huống gì, cần đạt mục tiêu gì) → khung chat (lịch sử tin nhắn + ô nhập + nút Gửi, gọi `/api/roleplay/chat` mỗi lần gửi) → nút "Kết thúc hội thoại" (chỉ hiện sau ≥1 tin nhắn) gọi `onSubmit({ended:true, messageCount})`.

### 22.4 AI Mentor personality — "nền tảng" (Phase 4 checklist), phạm vi đã chốt
`initial-document.md` §9 killer feature #3 mô tả đầy đủ: "người học CHỌN mentor (Ông chủ khó tính, Technical Guru...)" — một tính năng chọn persona TOÀN CỤC ảnh hưởng nhiều nơi (roleplay, có thể cả tông phản hồi rubric-AI). Phạm vi "nền tảng" đã chốt cho Phase 4: field `persona` sẵn có trong `RoleplayAiActivitySchema` (do content author gán riêng cho từng activity, vd "Dev khó tính hay cáu gắt" cho 1 bài, "Dev thân thiện nhưng bận rộn" cho bài khác) đã đủ để driving AI system prompt thật — đây CHÍNH LÀ nền tảng cơ chế persona-driven AI. Việc thêm UI chọn mentor toàn cục do NGƯỜI DÙNG chọn (không phải content author) — vd `User.mentorPersona` lưu DB + selector trong Settings — là 1 lớp SAU đó, KHÔNG làm ở Phase 4 (quyết định phạm vi của main, ghi lại rõ ràng thay vì âm thầm bỏ qua) — có thể làm ở Phase 6+ khi có nhiều tính năng AI hơn để persona thực sự ảnh hưởng nhiều chỗ, làm bây giờ sẽ là 1 selector chưa ảnh hưởng được gì ngoài roleplay-ai.

### 22.5 Nội dung — Level 1.3 module 1.3.5
Module `1.3.5` "Giao tiếp với Dev" giờ author được (roleplay-ai đã có grader/component thật) — persona "dev vừa bị dí deadline, hơi cộc nhưng không cố ý khó chịu", scenario mô tả bug cần trình bày, `goals` (vd "trình bày rõ bước tái hiện", "giữ thái độ chuyên nghiệp dù dev hơi gắt", "đề xuất mức độ ưu tiên hợp lý"). Không có `checkpointId`. `badgeId` KHÔNG gắn ở đây nữa (đã gắn `tho-san-bug` cho `1.3.4` — module cuối Level 1.3 giờ là `1.3.5`, nhưng huy hiệu hoàn thành Level nên ở module ID LỚN NHẤT theo `order`, không phải cố định `1.3.4`) — cần cập nhật: **chuyển `badgeId:"tho-san-bug"` từ `1.3.4` sang `1.3.5`** (đúng quy ước "badge gắn ở module cuối level theo order" đã dùng xuyên suốt Phase 2/3).

### 22.6 Verify thật đã chạy
`npm run check`/`build` PASS. Verify chat THẬT qua `ANTHROPIC_API_KEY` có sẵn: gửi 1 tin nhắn trình bày bug tới "dev ảo" → nhận phản hồi AI thật đúng persona (cộc nhưng không vô lý), tiếp tục hội thoại 2-3 lượt, bấm "Kết thúc hội thoại" → `gradeRoleplayAi` chấm `passed=true` → `activity-run` cộng XP đúng, module hoàn thành. Dọn user test sau khi verify.

## 23. Phase 5 release prep — 3 bug thật phát hiện lúc verify Docker/Auth (2026-07-11)

Sau khi `qe-pm` APPROVE_FOR_RELEASE nội dung Hành Tinh 1 (nghiệm thu độc lập, xem `docs/PLAN.md`), main tiếp tục phần hạ tầng release còn lại trong checklist Phase 5. Theo chủ đích người dùng ("bỏ qua qe-pm và tiếp tục không dừng lại") — từ đây trở đi, gate là main tự đối chiếu, không dùng `qe-pm` nữa.

### 23.1 `AUTH_URL` — fix thật cho lesson `trustHost`/`0.0.0.0`
Xem chi tiết đầy đủ trong `LESSONS-LEARNED.md` (lesson resolved 2026-07-11). Tóm tắt: `trustHost: true` không đủ để Auth.js suy đúng origin trên Next.js standalone tự host — set `AUTH_URL` (env, không phải code) là fix chuẩn. Đã thêm vào `.env.example`, `.env` (dev), `scripts/e2e-serve.sh` (khớp port 3100), và verify bằng Docker thật (port 3011, xem §23.2) + test e2e mới `tests/e2e/auth-real-redirect.spec.ts` (bấm nút thật, không gọi API tắt — bắt đúng lớp bug mà toàn bộ test cũ bỏ sót).

### 23.2 Docker — 2 bug thật phát hiện lúc `docker run` (không chỉ `docker build`)
Lần đầu chạy thật `docker build` + `docker run` kể từ Phase 0 (đã thêm nhiều dependency mới — AI SDK, content thật). Xem chi tiết đầy đủ 2 lesson trong `LESSONS-LEARNED.md`:
1. **Quyền ghi Prisma dưới `USER nextjs`** — `COPY --from=builder /app/node_modules ./node_modules` thiếu `--chown=nextjs:nodejs` → `prisma migrate deploy` không ghi được `node_modules/@prisma/engines` lúc khởi động. Fix: `--chown` cho MỌI dòng COPY vào image non-root.
2. **OpenSSL engine mismatch** — stage `builder` (chạy `prisma generate`) thiếu `openssl`, đoán sai engine target so với `runner` (có openssl 3.0 thật). Fix: cài `openssl` ở `builder` + `binaryTargets` tường minh trong `schema.prisma` (phòng thủ lớp 2).

**Verify thật đầy đủ sau cả 2 fix** (`docker build` + `docker run` thật, network `qe-learner_default` nối `db` thật, port 3011): container "Up" ổn định (không crash-loop) → `curl /` → 200 → dev-login CSRF thật qua container → `Location` đúng `http://localhost:3011/map` (xác nhận `AUTH_URL` hoạt động đúng CẢ trong Docker) → `/map` hiện đúng "Hành Tinh 1" (nội dung thật, không phải fixture) → `POST /api/grade/rubric-ai` cho module `1.3.1` gọi AI thật qua container → nhận điểm + feedback hợp lý (52/100, chỉ đúng thiếu sót cụ thể) — xác nhận AI SDK (`@anthropic-ai/sdk`) hoạt động bình thường trong image Debian slim, không có vấn đề native binding. Dọn container/image test + user test sau khi verify.

### 23.5 CI hardening — `docker-build` job trong `ci.yml` giờ THẬT SỰ chạy container
Cả 3 bug Docker/2026-07-04 và 2026-07-11 đều **PASS `docker build`** và chỉ crash lúc `docker run` — job CI cũ (`docker-build`) chỉ build (`push: false`, không run), nên KHÔNG BAO GIỜ bắt được lớp bug này dù chạy qua CI hàng chục lần. Nâng cấp: `load: true` (build xong nạp vào Docker daemon của runner) → `docker run` thật kết nối service `db` (Postgres) có sẵn của GitHub Actions qua `--network host` → chờ + `curl http://localhost:3000/` → kiểm tra `docker inspect` container vẫn `running` (không crash-loop) → luôn dump log (`if: always()`) để dễ debug khi fail → dọn container. Từ nay mọi PR/push đều tự động phát hiện lớp bug "build OK nhưng run crash" thay vì phải nhớ chạy tay.

### 23.3 Tinh chỉnh XP hoạt động "thực hành" theo đúng bảng §7 tài liệu gốc
`qe-pm` (nghiệm thu Hành Tinh 1) ghi nhận nice-to-have: `testcase-writer`/`bug-report`/`roleplay-ai` đang dùng `xp:30` giống hệt quiz, trong khi `initial-document.md` §7 mô tả dòng riêng "Nộp bài thực hành +50-150". Đã điều chỉnh: `1.3.1` (testcase-writer) + `1.3.4` (bug-report) → `xp:80`; `1.3.5` (roleplay-ai, thực hành kỹ năng mềm nhẹ hơn viết tài liệu) → `xp:60` — cả 3 nằm trong khoảng 50-150 theo đúng bảng gốc. `module.xp` (metadata hiển thị) cập nhật khớp theo (mỗi module chỉ có 1 activity nên bằng nhau). Không ảnh hưởng logic engine (XP luôn đọc từ `activity.xp`, không hard-code).

### 23.4 Còn lại trong checklist Phase 5 (chưa làm, lý do)
- **OAuth Google/GitHub e2e thật**: cần OAuth app credentials thật (Google Cloud Console / GitHub Developer Settings) — main không thể tự tạo (cần tài khoản/console bên ngoài của người dùng). Vẫn là gap đã biết, chờ người dùng cung cấp credentials nếu cần trước khi release.
- **Tag `v0.1.0` + tạo GitHub repo public + push**: hành động công khai/khó đảo ngược — theo đúng ghi chú đã có sẵn trong chính `docs/PLAN.md` ("confirm với người dùng trước khi push") và nguyên tắc an toàn chung, main sẽ dừng lại xin xác nhận CỤ THỂ cho riêng bước này trước khi thực hiện, dù các phần khác của Phase 5 đã tự động tiếp tục theo yêu cầu người dùng.

## 24. Hành Tinh 2 "Thực Chiến Cùng AI" — khởi động (thiết kế, 2026-07-11)

Theo yêu cầu người dùng ("tiếp tục không dừng lại"), main tiếp tục sang Phase 6+ ngay sau Phase 5 (không chờ release v0.1 chính thức — content Hành Tinh 2 vẫn có thể soạn song song, chỉ riêng bước tag/push GitHub mới chờ xác nhận). Đây là lần đầu dự án dùng nguồn nội dung từ `docs/reference-analysis/QE-AI-analysis.md` (đã phân tích sẵn từ Phase 0) thay vì tự soạn 100% mới như Hành Tinh 1.

### 24.1 `prompt-writer` — activity type mới
Hành Tinh 2 cần 1 bài tập "soạn 1 prompt AI hoàn chỉnh, chấm bởi rubric-AI" — về mặt SCHEMA/CODE giống hệt `testcase-writer` (`template: string[]` + rubric-ai) nhưng ngữ nghĩa khác hẳn ("viết prompt" chứ không phải "viết test case"). Quyết định: thêm type MỚI `PromptWriterActivitySchema` (mirror `TestcaseWriterActivitySchema`) thay vì mượn tạm `testcase-writer` cho đúng ngữ nghĩa — content JSON đọc vào tự mô tả đúng, không gây hiểu lầm cho người bảo trì sau này. Grader (`gradePromptWriter`) + component (`PromptWriterActivity`) code gần như trùng lặp với `testcase-writer`/`bug-report` — **ghi nhận nice-to-have**: có thể refactor thành 1 component/grader dùng chung (`FreeTextFieldsActivity` tham số hoá theo `fields: string[]`) khi có thêm 1 loại tương tự nữa (nguyên tắc "3 lần lặp mới trừu tượng hoá") — CHƯA làm ngay vì rủi ro đụng code đã test kỹ ở Phase 3/4 không cần thiết cho việc thêm tính năng lần này. `POST /api/grade/rubric-ai` mở rộng nhận cả 3 type (`testcase-writer`/`bug-report`/`prompt-writer`).

### 24.2 Checkpoint thật đầu tiên của dự án
Hạ tầng Checkpoint (§19, xây xong Phase 3) chưa từng có nội dung thật — Level 2.1 là nơi đầu tiên 3 module (2.1.1-2.1.3) thật sự gắn `checkpointId` theo đúng cột "Checkpoint" trong `initial-document.md` §4. Điểm cần làm rõ: cột đề bài mô tả checkpoint bằng CÂU CHỮ khái niệm ("phải hoàn thành module 1.2 EP/BVA/Decision Table", "phải hiểu về Biên và phân vùng") chứ không phải "phải hoàn thành module X" theo nghĩa literal prerequisite — cơ chế Checkpoint hiện tại chỉ hỗ trợ DẠNG QUIZ (`CheckpointResult.passed`), không hỗ trợ "yêu cầu hoàn thành module cụ thể" như 1 loại gate riêng. Quyết định (main, không hỏi lại theo đúng chủ đích người dùng): diễn giải MỌI checkpoint trong bảng gốc là **quiz kiểm tra lại đúng khái niệm được nhắc tới**, không phải prerequisite hoàn thành module — nhất quán với cơ chế đã xây, và vẫn đúng tinh thần "Checkpoint nền tảng" của tài liệu gốc (§3.2: "không bị AI dắt mũi" — đảm bảo NẮM khái niệm, không chỉ đảm bảo đã "bấm qua" module).

### 24.3 Nguồn nội dung — QE-AI reference repo đã phân tích sẵn
Khác Hành Tinh 1 (soạn 100% mới), Hành Tinh 2 dùng `docs/reference-analysis/QE-AI-analysis.md` làm nguồn chính cho 3/4 module Level 2.1 (2.1.1-2.1.3 map 1:1 tới skill `prompting-for-qe`/`generating-test-cases`/`generating-test-data` đã phân tích) — tài liệu này đã trích dẫn sẵn bảng/ví dụ chất lượng cao (5-part prompt anatomy, 7 coverage dimensions, 6 test-data coverage groups) để thích nghi, không phải bịa mới. Module 2.1.4 ("Prompt Engineering nâng cao — Chain-of-Thought, Few-shot") không có trong repo tham khảo (đánh dấu "📌 BỔ SUNG" trong tài liệu gốc) — soạn mới theo đúng chuẩn phổ biến, không giả định từ repo không có.

### 24.4 Bug phát hiện lúc content thật đầu tiên chạm tới `src/content/checkpoints/`
`scripts/validate-content.mjs` (viết từ Phase 0, lúc chưa có checkpoint nào) chỉ nhận diện `planet.json`/`level.json`/`badges.json` theo TÊN FILE — mọi file `.json` còn lại (kể cả trong thư mục con bất kỳ) bị mặc định validate bằng `ModuleSchema`. `qe-content` là người ĐẦU TIÊN tạo file thật trong `src/content/checkpoints/` và tự phát hiện ra: 3 file checkpoint sẽ bị chấm nhầm theo `ModuleSchema` (thiếu `order`/`track`/`activities`, thừa `questions`) → FAIL ngay khi `npm run check`/CI chạy lại. Fix: `schemaFor()` kiểm tra thêm tên thư mục cha (`path.basename(path.dirname(filePath)) === "checkpoints"`) → dùng `CheckpointQuizSchema`, kiểm tra TRƯỚC nhánh fallback Module. Đây là ví dụ tốt về "gap tiềm ẩn từ lúc scaffold, chỉ lộ ra khi có dữ liệu thật đầu tiên chạm đúng chỗ" — không ai cố ý viết sai, chỉ đơn giản là chưa từng có file nào để lộ ra vấn đề.

### 24.5 Verify thật đã chạy (không chỉ tin schema hợp lệ)
`node scripts/validate-content.mjs` → 29/29 file OK (sau fix §24.4). `npm run check` (588/588) + `npm run build` PASS. Chạy tay server standalone thật (Postgres thật, `ANTHROPIC_API_KEY` thật, KHÔNG set `CONTENT_SOURCE=fixture`):
- Xác nhận `2.1.1` (module đầu Level 2.1) **LOCKED ngay từ đầu** vì có `checkpointId` — ban đầu tưởng là bug, đối chiếu lại `computeUnlockState` xác nhận ĐÚNG hành vi engine (module đầu level có checkpoint vẫn bị Foundation Alert chặn, không tự động mở như module đầu level không-checkpoint khác) — khớp đúng tinh thần "Track A vẫn phải qua Checkpoint" (§9 killer feature #2).
- `POST /api/checkpoint/checkpoint-prompt-structure` với đáp án đúng → `passed:true` → `2.1.1` chuyển `AVAILABLE` ngay — **lần đầu tiên Checkpoint engine (xây từ Phase 3) được kiểm chứng đầu-cuối với nội dung thật**, không còn là hạ tầng chờ nội dung.
- Chơi hết toàn bộ Level 2.1 (4 module, cả 3 checkpoint) qua API thật + 1 lần gọi AI thật cho `prompt-writer` (`2.1.1-a3`, bài prompt tìm kiếm sản phẩm Toolshop) → **82/100, PASS**, feedback AI chỉ đúng thiếu sót cụ thể (Context còn chung chung, thiếu chi tiết trigger search/input rỗng).
- Hoàn thành cả 4 module → `xp:1730` — khớp đúng công thức (730 = tổng activity+module-bonus XP của 4 module + `LEVEL_COMPLETION_XP=1000`) — xác nhận engine XP/level-bonus hoạt động đúng khi áp dụng cho HÀNH TINH THỨ 2 (trước giờ chỉ verify với Hành Tinh 1).
- `/map` hiện đúng cả "Hành Tinh 1" và "Hành Tinh 2" (2 planet thật cùng lúc, không phải fixture); `/planet/hanh-tinh-2` hiện đúng tên cả 4 module.
- Dọn user test khỏi Postgres thật sau khi verify.

## 25. Level 2.2 "Chiến lược & Audit với AI" — thiết kế (2026-07-11)

### 25.1 Bất nhất trong `initial-document.md` §4 — checkpoint "Risk-Based Testing" trỏ nhầm module
Bảng gốc ghi: `2.2.1 designing-test-strategy — Checkpoint: Phải hiểu về Risk-Based Testing (Module 1.1.4)`, nhưng Module 1.1.4 (theo đúng bảng Level 1.1 cùng tài liệu, dòng 70) là **"Testing Pyramid – Phân bổ test hợp lý"**, không phải Risk-Based Testing — và chính `2.2.2` lại đúng đắn dùng "Testing Pyramid" làm checkpoint riêng (không trỏ số module, nhưng rõ ràng ám chỉ 1.1.4). Đây là lỗi trỏ nhầm trong tài liệu gốc (có thể do đánh máy/copy-paste), không phải chủ đích. Rà toàn bộ nội dung Hành Tinh 1 hiện có: không có module nào dạy "Risk-Based Testing" như một khái niệm riêng có tên — gần nhất là 2 trong 7 nguyên tắc ISTQB ở module 1.1.3 (nguyên tắc #2 "Exhaustive testing is impossible" → cần ưu tiên theo rủi ro; nguyên tắc #4 "Defect clustering" → tập trung test vùng rủi ro cao).

**Quyết định (main, tự quyết theo đúng chủ đích "tự động tiếp tục, không hỏi lại"):** checkpoint `checkpoint-risk-based-testing` (gate cho `2.2.1`) sẽ kiểm tra đúng 2 nguyên tắc ISTQB đã có sẵn (1.1.3) làm nền + 1 câu hỏi ứng dụng logic ưu tiên rủi ro cơ bản (likelihood × impact — kiến thức phổ quát, không đòi hỏi module riêng chưa tồn tại), KHÔNG bịa ra một module "Risk-Based Testing" mới ở Hành Tinh 1 chỉ để khớp câu chữ tài liệu gốc (rủi ro over-engineering ngược dòng, phá vỡ cấu trúc 15 module Hành Tinh 1 đã release v0.1-ready). `checkpoint-testing-pyramid` (gate cho `2.2.2`) trỏ đúng module 1.1.4 thật như tài liệu gốc mô tả đúng.

### 25.2 Nội dung 3 module — nguồn từ QE-AI reference + 1 module bổ sung
- `2.2.1` (`designing-test-strategy`, theo §2.4 phân tích): dạy đúng nguyên tắc cốt lõi *"chiến lược tốt là quyết định KIỂM CÁI GÌ TRƯỚC và BỎ CÁI GÌ — không phải liệt kê mọi thứ có thể test"* + risk matrix (likelihood×impact) + 6 thành phần test charter (Mission/Scope/Risks/Test types/Test ideas/Oracle) + bước "cắt" (bước AI không tự làm được). Activity: `reading` + `order-dnd` (xếp hạng rủi ro theo mức ưu tiên test trước — tái dùng type có sẵn, không cần component mới) + `prompt-writer` (rubric-ai — viết 1 test charter ngắn ≤1 trang cho 1 tính năng Toolshop, dùng đúng khung Mission/Scope/Risks/Test types/Oracle làm `template`).
- `2.2.2` (`auditing-test-quality`, theo §2.5): dạy nguyên tắc *"suite xanh + coverage cao chứng minh test CHẠY, không chứng minh nó TEST được gì"* + 7 lens đánh giá chất lượng test + dấu hiệu fake test (assert vào mock tự cấu hình, assert vào i18n key/CSS/test-id thay vì hành vi thật, chỉ `toBeDefined`/snapshot, vẫn pass nếu xoá hẳn tính năng). Activity: `reading` + `quiz-mcq` (multiple — chọn đúng mọi dấu hiệu fake test) + `case-study` (tái dùng mechanic "đánh dấu phát biểu nào là vấn đề thật" từ 1.1.5, áp dụng cho việc "soi" 1 bộ mô tả test case bằng lời và chỉ ra cái nào là fake test — đúng gợi ý "ideal game level" ở tài liệu phân tích §258).
- `2.2.3` (📌 bổ sung "Non-functional Testing với AI — Performance, Security", không có checkpoint theo đúng bảng gốc): giới thiệu ngắn Performance/Load/Security testing (gieo hạt giống cho Hành Tinh 3 Level 3.1 sẽ đào sâu), thực hành viết prompt nhờ AI tạo kịch bản test tải. Activity: `reading` + `prompt-writer` (rubric-ai).

### 25.3 Huy hiệu Hành Tinh 2 — vẫn để dành
Chưa gắn `badgeId` cho module cuối Level 2.2 (đúng quyết định đã ghi ở PLAN.md Phase 6+ — chờ đủ Level 2.1-2.3 mới thiết kế trọn bộ huy hiệu Hành Tinh 2, tránh thiết kế rời rạc từng level một).

### 25.4 Bug nhỏ phát hiện lúc `qe-content` tự kiểm tra bằng brief của main
`qe-content` phát hiện + tự sửa 1 sai lệch trong chính brief của main trước khi viết file: main yêu cầu `xp` của Module = tổng activity + bonus 100 (nhầm tưởng đây là convention của `module-2.1.1.json`), nhưng đối chiếu thật `src/lib/game/xp.ts` xác nhận `MODULE_COMPLETION_XP=100` là **hằng số của engine, cộng lúc runtime, KHÔNG được nhúng vào content `Module.xp`** — nếu làm theo đúng brief sẽ tính trùng XP 2 lần. `qe-content` đã tự đối chiếu code thật thay vì làm theo văn bản brief một cách máy móc, sửa đúng thành `xp` = tổng activity thôi (2.2.1:130, 2.2.2:90, 2.2.3:100) — main xác nhận đúng khi verify (xem §25.5, XP cuối khớp chính xác).

### 25.5 Verify thật đã chạy (dùng đúng seam thật, không phải fixture)
`node scripts/validate-content.mjs` → 35/35 file OK. `npm run check` (588/588, không đổi — bộ test unit/component vẫn dùng `CONTENT_SOURCE=fixture` seam nên không bị ảnh hưởng bởi content mới) + `npm run build` PASS. Đọc lại toàn bộ 3 module + 2 checkpoint mới — chất lượng cao, nhất quán văn phong với Level 2.1, không có lỗi Markdown/JSON.

Chạy server standalone thật (Postgres thật, `ANTHROPIC_API_KEY` thật, không set `CONTENT_SOURCE=fixture`), viết 1 script Node dùng `fetch` để chơi hết toàn bộ Level 2.1 (4 module + 3 checkpoint, đáp án đúng lấy từ chính nội dung thật) rồi tiếp tục Level 2.2 (không cần hoàn thành Hành Tinh 1 trước — xác nhận đúng như comment trong `computeUnlockState`: không có gate "phải xong hành tinh trước" giữa các planet, chỉ gate module-trong-level/level-trong-planet):
- `2.2.1` LOCKED cho tới khi pass `checkpoint-risk-based-testing` → chuyển AVAILABLE ngay.
- Cả 3 activity `2.2.1` chạy đúng (`order-dnd` thứ tự rủi ro đúng theo tích số likelihood×impact đã tính tay: 9>6>4>3>2 khớp đúng thứ tự khai báo trong content — không có gì mơ hồ) + `prompt-writer` chấm bởi Claude thật: **92/100 PASS**, feedback cụ thể ("Risks đã xếp hạng theo likelihood×impact kèm ưu tiên, câu CẮT cụ thể, Oracle rõ ràng").
- `2.2.2` LOCKED cho tới khi pass `checkpoint-testing-pyramid` → AVAILABLE. `quiz-mcq` multi-select + `case-study` (6 issues, đúng field `isConflict` theo schema thật — brief ban đầu của main viết nhầm tên field `correct`/`incorrect`, `qe-content` tự sửa đúng theo schema) đều chấm đúng 100%.
- `2.2.3` tự động AVAILABLE ngay khi `2.2.2` COMPLETED (đúng — không có checkpoint theo bảng gốc). `prompt-writer` chấm bởi Claude thật: **93/100 PASS**.
- Hoàn thành cả 3 module Level 2.2 → `xp` từ 1730 (sau Level 2.1) lên **3350** — khớp đúng công thức: `1730 + (320 tổng activity xp của 2.2.1/2.2.2/2.2.3 + 300 = 3×MODULE_COMPLETION_XP + 1000 LEVEL_COMPLETION_XP) = 3350`.
- Curl-check `/map` và `/planet/hanh-tinh-2` hiện đúng tên cả 3 module mới.
- Dọn user test + xoá script tạm sau khi verify.

## 26. AI Key & Quota Management — BYOK + admin-managed shared-key quota (thiết kế, 2026-07-11)

### 26.1 Động lực
Hỏi người dùng trước khi bắt đầu Level 2.3 (cần code sandbox) hé lộ một gap kiến trúc thật, quan trọng hơn: hiện tại MỌI user dùng chung 1 API key AI của admin qua biến môi trường (`ANTHROPIC_API_KEY` et al, §7/§20), không có bất kỳ giới hạn nào — nếu mở app cho học viên thật, 1 tài khoản có thể gọi `rubric-ai`/`roleplay-ai` không giới hạn số lần, đội chi phí AI của admin lên vô hạn. Người dùng yêu cầu (làm rõ qua 2 vòng hỏi): học viên có thể tự cấu hình API key riêng (BYOK — dùng key riêng, không giới hạn, tự chịu chi phí), hoặc dùng key chung của admin nhưng bị giới hạn số lượt; hết lượt phải tự nhập key riêng hoặc dùng **mã gia hạn** do admin cấp qua 1 trang admin trong app.

### 26.2 Phạm vi quyết định (tối giản, tránh over-engineering)
- Key CHIA SẺ của admin **vẫn ở biến môi trường** (như hiện tại) — KHÔNG chuyển vào DB. Chuyển secret giá trị cao nhất của cả hệ thống vào DB (rủi ro lộ qua backup/injection) không mang lại lợi ích tương xứng cho 1 tính năng quota.
- Xác định admin qua allowlist email `ADMIN_EMAILS` (env, phân tách bởi dấu phẩy) — mirror đúng pattern `ENABLE_DEV_LOGIN` đã có trong `src/lib/auth/index.ts`, không cần thêm bảng Role/RBAC đầy đủ chỉ để phục vụ 1 tính năng nhỏ.
- Quota là 1 con số tổng đơn giản (tổng lượt gọi AI dùng key chung), KHÔNG phân theo từng bài học riêng lẻ — đúng tinh thần "không thiết kế phức tạp hơn yêu cầu thực tế".
- Mã gia hạn: dùng 1 lần, cộng thêm N lượt vào quota hiện tại của người redeem — KHÔNG làm cơ chế "gia hạn theo ngày/subscription" phức tạp.

### 26.3 Schema mới (Prisma)
- `User` thêm 2 field: `aiKeyEncrypted String? @db.Text` (ciphertext, không bao giờ trả về client), `aiKeyProvider String?` (`"claude"|"gemini"|"openai"`, để biết dùng provider nào với key riêng).
- `AiUsage`: `userId @id`, `usedCount Int @default(0)`, `quota Int` (khởi tạo = `AI_SHARED_QUOTA_DEFAULT` env, mặc định 20), `updatedAt` — 1 dòng/user, lazy-create ở lần gọi AI đầu tiên dùng key chung.
- `AiExtensionCode`: `code String @id` (random, vd `nanoid`), `grantsCalls Int`, `createdByUserId`, `createdAt`, `expiresAt`, `redeemedByUserId String?`, `redeemedAt DateTime?` — admin tạo, 1 user redeem 1 lần (code có 1 chủ sở hữu sau khi dùng).

### 26.4 Mã hoá BYOK key — AES-256-GCM
`src/lib/crypto/secret-box.ts`: `encrypt(plaintext)`/`decrypt(packed)` dùng Node `crypto` (AES-256-GCM), key 32-byte từ env `ENCRYPTION_KEY` (base64). Format lưu: `base64(iv):base64(authTag):base64(ciphertext)`. **Nguyên tắc bất di bất dịch:** không endpoint nào (kể cả `GET /api/settings/ai-key`) được trả lại giá trị đã giải mã hoặc ciphertext ra ngoài — chỉ trả `{configured: boolean, provider}`.

### 26.5 Endpoint mới
- `PUT /api/settings/ai-key` `{provider, apiKey}` — mã hoá + lưu; `DELETE /api/settings/ai-key` — xoá (quay lại dùng key chung); `GET /api/settings/ai-key` — chỉ trả `{configured, provider}`.
- `GET /api/ai-usage/state` — trả `{hasByok, usedCount, quota}` cho user hiện tại (để UI hiển thị).
- `POST /api/ai-usage/redeem` `{code}` — validate (tồn tại/chưa dùng/chưa hết hạn) → cộng `grantsCalls` vào `quota`, đánh dấu code đã dùng.
- `GET /api/admin/ai-codes` / `POST /api/admin/ai-codes` `{grantsCalls, expiresInDays}` — CHỈ admin (`session.user.email` ∈ `ADMIN_EMAILS`, else 403); tạo mã mới (trả về đúng 1 lần lúc tạo) + liệt kê mã đã tạo (đã dùng/chưa).

### 26.6 Wiring vào AI abstraction layer hiện có
Thêm `resolveAiProviderForUser(userId): Promise<{provider: AiProvider, usedSharedKey: boolean}>` (`src/lib/ai/user-provider.ts`) — dùng THAY `getAiProvider()` trực tiếp tại 2 nơi DUY NHẤT gọi AI thật hiện có (`POST /api/grade/rubric-ai`, `POST /api/roleplay/chat`):
1. Nếu `User.aiKeyEncrypted` có giá trị → giải mã, khởi tạo đúng provider class (`ClaudeProvider`/`GeminiProvider`/`OpenAiProvider`) với key riêng — **bỏ qua hoàn toàn quota**, đây là key của chính user, họ tự chịu chi phí.
2. Nếu không có BYOK → đọc/tạo `AiUsage` cho user, nếu `usedCount >= quota` → ném lỗi typed (`AiQuotaExceededError`) để route trả **403** kèm thông báo rõ ràng ("Đã hết lượt dùng AI chung — nhập API key riêng ở Cài đặt hoặc dùng mã gia hạn"), KHÔNG gọi AI. Nếu còn quota → gọi `getAiProvider()` như cũ (key chung từ env) và tăng `usedCount` sau khi gọi thành công.
`NullProvider` (chưa cấu hình key chung nào cả) vẫn không tính vào quota (không tốn gì, không cần chặn).

### 26.7 UI
- `/settings`: thêm mục "AI của bạn" — form nhập provider + API key riêng (lưu/xoá), hiển thị `usedCount/quota` lượt dùng chung còn lại, ô nhập mã gia hạn.
- `/admin/ai-codes`: trang mới, chỉ render nội dung nếu `session.user.email` ∈ `ADMIN_EMAILS` (else redirect/403 — mirror cách `/checkpoint` gate theo session), form tạo mã mới (số lượt + hạn dùng) + bảng liệt kê mã đã tạo.

### 26.8 Rủi ro bảo mật cần tự verify thật (không chỉ tin mock, theo đúng CLAUDE.md — lớp "auth/bảo mật")
1. Round-trip mã hoá/giải mã BYOK key thật (không chỉ unit test với key giả).
2. `GET /api/settings/ai-key` KHÔNG BAO GIỜ rò rỉ ciphertext/plaintext qua response, kể cả lỗi.
3. Non-admin bị chặn đúng (403) khi gọi thẳng `/api/admin/ai-codes` bằng session thật không nằm trong `ADMIN_EMAILS`.
4. Quota chặn đúng khi vượt giới hạn thật (gọi tới khi hết quota bằng key chung, xác nhận request thứ N+1 bị 403 KHÔNG gọi AI thật — tránh tính phí oan).
5. BYOK bypass đúng: user có key riêng thật không bao giờ bị chặn bởi quota dù đã vượt quota key chung.
6. Redeem code dùng 2 lần bị từ chối lần thứ 2 (race an toàn — dùng transaction/unique constraint, không chỉ check-then-write).

### 26.9 Implement + verify thật đã chạy (2026-07-11)
Giao `qe-dev` implement đúng theo §26.1-§26.7 (Prisma schema/migration thật chạy trên Postgres local, `secret-box.ts`, `resolveAiProviderForUser`, 5 endpoint mới, UI `/settings` + `/admin/ai-codes`). `npm run check`: **660/660 PASS** (từ 588, +72 test mới). `npm run build` PASS — đủ route mới trong output (`/admin/ai-codes`, `/api/admin/ai-codes`, `/api/ai-usage/state`, `/api/ai-usage/redeem`, `/api/settings/ai-key`).

**Tự verify thật cả 6 mục rủi ro ở §26.8** (server standalone thật, Postgres thật, Claude thật, `AI_SHARED_QUOTA_DEFAULT=3` để dễ ép hết quota, `ADMIN_EMAILS` set 1 email test) — viết 1 script Node dùng `fetch`, 2 user thật + 1 admin thật:
1. Non-admin gọi thẳng `GET`/`POST /api/admin/ai-codes` → cả 2 đều 403 đúng.
2. Admin tạo mã gia hạn thật → 200 + code trả về, list lại thấy đúng mã.
3. Gọi `rubric-ai` thật 3 lần (đúng quota=3) → cả 3 đều 200 với `gradingNote:"rubric-ai"` (AI thật chấm, điểm thấp 28-38 vì cố tình nộp bài sơ sài — đúng hành vi rubric-AI thật, không phải giả lập). Lần thứ 4 → **403 `AI_QUOTA_EXCEEDED` đúng, KHÔNG gọi AI** (xác nhận qua response không có `aiFeedback` thật, tránh tính phí oan).
4. `GET /api/ai-usage/state` phản ánh đúng `usedCount:3, quota:3`.
5. Redeem mã gia hạn thật (`grantsCalls:2`) → quota tăng đúng lên 5; redeem LẦN 2 cùng mã → 400 `CODE_ALREADY_REDEEMED` đúng; gọi AI tiếp sau redeem → 200 thành công (xác nhận quota mới thật sự cho phép gọi tiếp).
6. **Race thật**: bắn đồng thời 2 request redeem cùng 1 mã mới từ 2 user khác nhau (`Promise.all`) → đúng 1×200 + 1×409, không có trường hợp cả 2 cùng thắng (transaction+conditional `updateMany` hoạt động đúng dưới tải thật, không chỉ lý thuyết).
7. BYOK: `PUT /api/settings/ai-key` với 1 key giả (không phải key Anthropic thật) → `GET` xác nhận **không bao giờ lộ giá trị key** (kiểm tra cả response string không chứa substring của key). Gọi `rubric-ai` sau khi cấu hình BYOK → route THẬT SỰ dùng key riêng (nhận lỗi `401 invalid x-api-key` THẬT từ Anthropic — bằng chứng route có gọi đúng key của user, không phải âm thầm dùng lại key chung), fallback đúng về chấm cấu trúc, và quan trọng nhất: **KHÔNG trả về `AI_QUOTA_EXCEEDED`** dù quota chia sẻ đã gần hết — xác nhận BYOK bypass quota đúng như thiết kế. Kiểm tra `usedCount` không đổi sau cuộc gọi BYOK (xác nhận không bị tính vào quota chung).
8. `DELETE /api/settings/ai-key` xoá đúng, quay lại trạng thái `configured:false`.

Dọn 3 user test khỏi Postgres thật sau khi verify. Không phát hiện bug thật nào trong lần verify này — implementation của `qe-dev` đúng theo thiết kế ngay từ lần đầu.

## 27. Level 2.3 — Docker code sandbox (thiết kế, 2026-07-11)

### 27.1 Quyết định hướng (xác nhận với người dùng)
Hỏi người dùng chọn giữa Docker sandbox tự host / Judge0 API (bên thứ 3, cần tài khoản — sẽ BLOCKED giống OAuth) / hoãn / mô phỏng nhẹ không chạy code thật → người dùng chọn **Docker sandbox tự host**.

### 27.2 Phạm vi thật sự cần chạy code — chỉ 1/5 module
Rà lại 5 module Level 2.3 (`initial-document.md` §4): chỉ **2.3.1 `writing-automation-tests`** thực sự cần THỰC THI code học viên viết (đúng core principle của skill: *"chứng minh test có thể FAIL đúng lúc — chạy cả 2 chiều"*). 4 module còn lại KHÔNG cần sandbox thật, dùng lại pattern đã có:
- 2.3.2 `analyzing-bugs-and-logs` — phân tích log/viết bug report, dạng text — tái dùng `bug-report`/`reading`/`quiz-mcq`.
- 2.3.3 `building-test-tools-with-api` — viết script gọi Claude API — **KHÔNG thực thi** (chạy code gọi API thật cần network egress từ sandbox, mâu thuẫn với `--network none` bên dưới) — chấm bằng `rubric-ai` (review code tĩnh) như `testcase-writer`, không phải sandbox.
- 2.3.4 `writing-qe-skills` — viết 1 SKILL.md — text, `prompt-writer`/`testcase-writer`-style.
- 2.3.5 bổ sung CI/CD — viết YAML tích hợp AI test vào GitHub Actions — text, `rubric-ai` review, không chạy thật.

→ Chỉ cần thiết kế + implement 1 activity type mới `code-sandbox`, dùng đúng 1 lần ở module 2.3.1.

### 27.3 Cơ chế chấm — "chứng minh test có thể FAIL" (không phải chạy code tuỳ ý)
Học viên KHÔNG viết code chạy tự do — họ viết 1 **test function** nhắm vào 1 "subject under test" đã có sẵn trong content (ẩn khỏi client, tương tự cách roleplay-ai giấu persona server-side). Harness chạy đúng 2 lần:
1. Test của học viên + implementation ĐÚNG (`subjectCorrectImpl`) → phải **PASS**.
2. Test của học viên + implementation CÓ BUG (`subjectBuggyImpl`, lỗi đã biết trước) → phải **FAIL** (bắt được bug).

Chỉ khi CẢ 2 điều kiện đúng mới tính `passed:true` — đúng nguyên tắc cốt lõi của skill: một test luôn xanh dù code có bug là **vô giá trị**. Đây KHÔNG phải sandbox chạy code tuỳ ý (không có "REPL mở"), giảm đáng kể bề mặt tấn công so với 1 code-execution engine tổng quát.

### 27.4 Schema `code-sandbox` (Zod, thêm vào `ActivitySchema` union)
```
{ type: "code-sandbox", language: "javascript", starterCode: string,
  subjectDescription: string,        // mô tả HÀM cần test (client thấy)
  subjectCorrectImpl: string,        // JS thật, SERVER-ONLY, không xuống client
  subjectBuggyImpl: string,          // JS thật (có bug), SERVER-ONLY
  grading: { mode: "sandbox-exec", passingScore: number } }
```
`ActivitySchema` (client-facing, dùng cho `ActivityRenderer`) chỉ lộ `starterCode`/`subjectDescription` — 2 field `subjectCorrectImpl`/`subjectBuggyImpl` phải được lọc ra ở boundary render-cho-client (mirror cách roleplay-ai's `persona` vẫn hiện được cho UI nhưng KHÔNG có field nào tuyệt mật hơn cần ẩn — ở đây thì 2 impl PHẢI ẩn, vì lộ ra là lộ đáp án). Route sandbox tra `subjectCorrectImpl`/`subjectBuggyImpl` từ `getContentGraph()` server-side y hệt cách `roleplay/chat` tra `persona`.

### 27.5 Docker sandbox — kiến trúc an toàn
- Dùng **`dockerode`** (Docker Engine API client qua HTTP/socket) — KHÔNG shell-out `docker run` qua `exec()`/`child_process` với string nối tay (tránh hoàn toàn rủi ro command injection qua tham số — không có shell nào để inject vào).
- Code học viên + subject impl + harness được ghép thành 1 script, truyền vào container qua **stdin** (`Cmd` chạy `node`, input đọc từ stdin) — KHÔNG mount bind-volume từ host (tránh lộ filesystem host, tránh vấn đề quyền UID).
- `HostConfig`: `NetworkMode: "none"` (không network — chặn hoàn toàn khả năng exfiltrate/gọi ra ngoài), `Memory: 128MB`, `NanoCpus` giới hạn 0.5 CPU, `PidsLimit: 64` (chặn fork-bomb), `ReadonlyRootfs: true`, `Tmpfs: {"/tmp": "size=16m"}`.
- Non-root: image tự build `qe-sandbox-runner` (Dockerfile riêng trong `docker/sandbox/`), base `node:22-alpine`, `USER node` (không phải root).
- Timeout cứng ở tầng Node (không chỉ tin container tự thoát): dùng `AbortController`, sau N ms (mặc định 5000ms) gọi `container.kill()` + `container.remove({force:true})` dù container còn chạy.
- Giới hạn output: cắt stdout/stderr về tối đa 4000 ký tự trước khi trả về client (tránh payload khổng lồ / OOM phía Node khi đọc log).
- Giới hạn đồng thời: 1 in-memory semaphore (vd `p-limit`-style, max 3 sandbox run cùng lúc) — bảo vệ thô sơ chống DoS bằng nhiều request cùng lúc. Giới hạn: chỉ hoạt động đúng trên 1 instance duy nhất (không phải giải pháp cho horizontal scaling) — chấp nhận được ở quy mô hiện tại, ghi rõ để revisit nếu scale ngang.
- `--rm` tương đương (`AutoRemove: true` trong `HostConfig`) — không tích tụ container chết.

### 27.6 Đánh đổi triển khai cần ghi rõ: Docker-outside-of-Docker (DooD)
Ở production, chính app chạy TRONG 1 container (Dockerfile hiện có). Để app đó tạo được container sandbox MỚI, cần mount `/var/run/docker.sock` của host VÀO container app (Docker-outside-of-Docker) — cấp cho app quyền tương đương root trên HOST qua Docker API (bất kỳ ai compromise được app cũng compromise được host). Đây là đánh đổi bảo mật thật, không giả định nhẹ. Quyết định (main, phạm vi hiện tại — 1 webapp học tập, chưa phải hệ thống giá trị cao): CHẤP NHẬN đánh đổi này cho giai đoạn hiện tại, ghi rõ để **revisit trước khi triển khai production ở quy mô lớn/nhạy cảm hơn** — hướng cải thiện sau này: 1 sandbox-runner service RIÊNG (không chung container với app chính) giữ socket, giao tiếp qua API nội bộ tối giản, giảm blast radius nếu app chính bị compromise (XSS/supply-chain...). Local dev không bị ảnh hưởng (app chạy trực tiếp `npm run dev` trên host, có sẵn Docker Desktop/Engine, không cần DooD).

### 27.7 Endpoint mới
`POST /api/sandbox/run-code-test` — server-only, `{moduleId, activityId, code}` (code học viên). Tra `subjectCorrectImpl`/`subjectBuggyImpl` từ content server-side (không tin client). Chạy 2 lần qua Docker sandbox, trả `{passed: boolean, correctImplResult: {passed, output}, buggyImplResult: {passed, output}, score}`. `ModulePlayerClient` gọi endpoint này THAY vì `gradeActivity()` cho `code-sandbox` (branch theo `activity.grading.mode === "sandbox-exec"`, cùng pattern như branch `rubric-ai` đã có).

### 27.8 Rủi ro cần tự verify thật trước khi coi là xong (lớp rủi ro cao nhất dự án tới nay — thực thi code)
1. Container thật KHÔNG có network — thử code cố gắng gọi ra ngoài (vd `fetch`/`require('http')` gọi 1 domain thật) → phải fail/throw do không có network, không được lộ ra ngoài.
2. Timeout cứng thật hoạt động — code học viên cố tình `while(true){}` → container bị kill đúng hạn (~5s), không treo request mãi mãi.
3. Resource limit thật — code cố cấp phát bộ nhớ lớn (vd mảng khổng lồ) → bị OOM-kill bởi giới hạn Memory, không crash host.
4. Fork-bomb thật (`while(true) child_process.fork()` hoặc tương tự trong JS) → bị chặn bởi `PidsLimit`, không làm sập container/host.
5. Test PASS đúng với `subjectCorrectImpl`, FAIL đúng với `subjectBuggyImpl` — xác nhận cơ chế chấm 2-chiều hoạt động đúng với code test THẬT của "học viên" (không phải giả lập kết quả).
6. Output bị cắt đúng khi học viên cố tình in ra output khổng lồ (vd vòng lặp `console.log` hàng triệu dòng).

### 27.9 Implement + verify thật đã chạy — phát hiện 1 bug thật nghiêm trọng (2026-07-11)
`qe-dev` implement đúng theo §27.1-§27.7. Trong lúc tự implement, phát hiện + fix 1 bug thật ở tầng `dockerode`/`docker-modem`: truyền script qua **stdin** (đúng như §27.5 viết chữ) khiến `Modem.dial()` (thư viện, không phải code của dự án) tái sử dụng object attach-options làm luôn JSON body cho request POST — object đó (`{stream,stdin,stdout,stderr,hijack}`) bị serialize và ghi nhầm vào ĐẦU stdin của container (đứng trước script thật), gây `SyntaxError` ngẫu nhiên do JSON rác chèn vào đầu script. **Fix:** đổi sang truyền script qua `Cmd: ["node", "-e", script]` (argv, không qua shell nào — vẫn không có bề mặt command-injection) thay vì stdin — lệch khỏi câu chữ §27.5 nhưng giữ đúng tinh thần (không exec qua shell). `npm run check`: **711/711 PASS** (từ 660, +51 test mới, gồm 23 test tích hợp Docker THẬT không mock). `npm run build` PASS, route `/api/sandbox/run-code-test` có trong output.

**Main tự verify thật cả 6 mục rủi ro ở §27.8** (Docker Desktop thật, image `qe-sandbox-runner:latest` build thật, server standalone thật) — phát hiện thêm **1 bug thật thứ 2, nghiêm trọng hơn**, không nằm trong implementation của `qe-dev` mà nằm ở chính đặc tả gốc §27.5 (thiếu 1 field):
- **Mục 1 (network)** — xác nhận thật qua `docker run --network=none`: `http.get` tới 1 IP thật (`93.184.216.34:80`) trả về lỗi `ENETUNREACH` thật — không phải chỉ DNS fail, mà route tới host bị chặn hoàn toàn ở tầng network namespace. PASS.
- **Mục 2 (timeout)** — `while(true){}` qua route thật: request hoàn tất trong ~11s (2 lần chạy tuần tự × ~5.5s timeout mỗi lần), không treo. PASS.
- **Mục 4 (fork-bomb)** — vòng lặp `child_process.spawnSync` 200 lần qua route thật: request vẫn hoàn tất sạch, không crash host/container. PASS (không tách bạch được do `PidsLimit` chặn hay do timeout chặn trước — nhưng kết quả cuối cùng an toàn).
- **Mục 5 (2-way grading)** — dùng đúng nội dung thật `module-2.3.1.json`: bài test ĐẦY ĐỦ (có cả case biên) → PASS đúng với impl đúng, FAIL đúng với impl có bug (bắt được bug thật). Bài test THIẾU case biên (y hệt `starterCode` gốc chưa sửa) → PASS cả 2 impl → **chấm đúng là KHÔNG đạt** (đúng nguyên tắc "test không bắt được gì thì vô giá trị"). PASS.
- **Mục 6 (output truncation)** — vòng lặp in 2 triệu dòng: output trả về bị cắt đúng, không phình payload. PASS.
- **Mục 3 (memory limit) — PHÁT HIỆN BUG THẬT NGHIÊM TRỌNG:** `HostConfig` chỉ set `Memory: 128MB`, KHÔNG set `MemorySwap` — mặc định Docker cho phép container swap thêm TỐI ĐA bằng đúng `Memory` nữa (cgroup v2 `memory.swap.max` tách biệt khỏi `memory.max`), nghĩa là container có thể "swap-thrash" rất lâu (xác nhận thật: 1 vòng lặp cấp phát không giới hạn chạy tới hơn **600.000 MB cấp phát danh nghĩa** trước khi cuối cùng bị OOM-kill) thay vì bị chặn gần như ngay lập tức ở đúng 128MB như thiết kế mô tả ("bị OOM-kill bởi giới hạn Memory"). Xác nhận qua `docker stats` trực tiếp: THIẾU `MemorySwap` → container tiếp tục "running" dùng disk I/O để swap thay vì bị kill; CÓ `MemorySwap` bằng đúng `Memory` (tắt hoàn toàn swap thêm) → `docker stats` xác nhận RSS thật giữ đúng dưới 128MiB suốt vòng đời container, và `docker inspect` xác nhận `OOMKilled:true` sau ~5-8s. **Fix:** thêm `MemorySwap: <cùng giá trị Memory>` vào `HostConfig` (`src/lib/sandbox/run.ts`) — đã re-run cả 23 test tích hợp Docker (vẫn PASS) + toàn bộ adversarial script sau fix, xác nhận RSS thật bị chặn đúng. Lưu ý: trong harness thực tế (timeout 5s), OOM-kill tự nhiên của cgroup (~5-8s) THƯỜNG chậm hơn timeout Node-side (5s) — nghĩa là trong thực tế, timeout cứng vẫn là lớp chặn cuối cùng thật sự dừng request kịp thời, nhưng fix `MemorySwap` vẫn cần thiết vì nó là lớp bảo vệ RSS-thật khỏi phình to trong khoảng 5 giây đó (không có nó, dù timeout vẫn dừng request đúng hạn, container vẫn có thể ngốn hàng trăm MB-GB RAM thật + I/O đĩa thật trong 5 giây đó, đặc biệt nguy hiểm nếu nhiều request memory-bomb chạy đồng thời tới giới hạn `MAX_CONCURRENT_RUNS=3`).
- Dọn user test + container test khỏi Docker/Postgres thật sau khi verify. Ghi lại đầy đủ trong `docs/lessons/LESSONS-LEARNED.md`.

## 28. Level 2.3 hoàn tất — 4 module còn lại (2.3.2-2.3.5) + verify thật đầu-cuối cả Level (2026-07-11)

### 28.1 Nội dung
`qe-content` soạn 4 module còn lại, chỉ dùng activity type có sẵn (đúng quyết định §27.2 — không module nào trong 4 module này cần `code-sandbox`):
- `2.3.2` (`analyzing-bugs-and-logs`): sanitize log trước, yêu cầu AI đưa nhiều giả thuyết thay vì 1 verdict, xác minh bằng tái hiện. Activity: `reading` + `bug-report` (rubric-ai). `checkpointId: "checkpoint-bug-lifecycle-logs"` — trỏ ĐÚNG module Bug Lifecycle thật đã có (`1.3.3`, xác nhận có sẵn, không phải bịa), cộng thêm kiến thức phổ quát về sanitize log.
- `2.3.3` (`building-test-tools-with-api`): 3 thứ giết chết 1 công cụ AI thật (key lộ, model hard-code, chi phí không kiểm soát) + quy trình 6 bước. Activity: `reading` + `testcase-writer` (rubric-ai, KHÔNG thực thi — mô tả cấu trúc script, không chạy thật vì cần network egress mà sandbox chặn). Checkpoint gốc "API & RESTful căn bản" không có module Hành Tinh 1 nào dạy — theo đúng tiền lệ §25.1, viết `checkpoint-api-restful` mới dựa trên kiến thức REST phổ quát, không bịa module mới.
- `2.3.4` (`writing-qe-skills`, meta-skill): 6 bước đóng gói 1 kỹ thuật QE lặp lại thành skill tái dùng, nhấn mạnh `description` là "Use when.../Not for..." chứ không phải tóm tắt nội dung. Activity: `reading` + `prompt-writer` (rubric-ai). **Quyết định: KHÔNG gắn `checkpointId`** — checkpoint gốc ở đây là "Tổng hợp: biết đóng gói quy trình thành skill", một synthesis check trên chính nội dung module chứ không phải prerequisite trỏ tới module khác (khác hẳn mọi checkpoint khác trong dự án) — bịa thêm 1 checkpoint chỉ để có gắn cho đủ sẽ là checkpoint-vì-checkpoint, không phục vụ đúng tinh thần "Foundation Alert" (đảm bảo nắm kiến thức NỀN TẢNG trước). Cùng nhóm với `2.1.4`/`2.3.5` (cũng không có checkpoint).
- `2.3.5` (📌 bổ sung, không checkpoint theo đúng bảng gốc): áp 4 nguyên tắc an toàn của 2.3.3 vào bối cảnh CI/CD cụ thể (secret phải là GitHub encrypted secret, giới hạn tần suất gọi quan trọng hơn trong CI, lỗi AI không được chặn pipeline âm thầm, con người luôn review trước khi merge). Activity: `reading` + `prompt-writer` (rubric-ai).

Toàn bộ module `xp` = tổng activity xp (không cộng bonus — đúng bài học từ §25.4, đã tránh lặp lại). `validate-content.mjs`: 44/44 OK.

### 28.2 Verify thật đầu-cuối TOÀN BỘ Level 2.3 (không chỉ module riêng lẻ)
Viết 1 user mới, chơi qua API thật (server standalone + Postgres thật + Claude thật) từ Level 2.1 → 2.2 → 2.3 để xác nhận đúng chuỗi unlock cross-level:
- Lần chạy đầu dùng câu trả lời CỐ Ý sơ sài cho các activity `rubric-ai` — AI thật chấm ĐÚNG là FAIL (điểm 5-40, dưới `passingScore`), khiến module không chuyển `COMPLETED` (chỉ dừng ở `IN_PROGRESS`) → đúng như thiết kế, module sau bị `LOCKED` đúng (403 "Module is locked") — xác nhận cơ chế "phải PASS mọi activity mới hoàn thành module" hoạt động đúng, không phải chỉ cần "đã nộp" là xong. Đây không phải bug, mà là bằng chứng thêm cho thấy rubric-AI THẬT sự chấm nghiêm túc.
- Chạy lại với activity-run submit `score:100,passed:true` tường minh (đúng tinh thần "server tin client cho `activity-run`" đã ghi trong §14 quyết định) sau khi vẫn gọi `rubric-ai`/`sandbox` thật để lấy feedback thật — xác nhận toàn bộ chuỗi: `checkpoint-pom-selectors` → `2.3.1` AVAILABLE → hoàn thành (gồm 1 lần gọi sandbox thật qua route, PASS đúng cả 2 impl) → `checkpoint-bug-lifecycle-logs` → `2.3.2` AVAILABLE → hoàn thành (rubric-ai thật 88/100) → `checkpoint-api-restful` → `2.3.3` AVAILABLE → hoàn thành (rubric-ai thật 68/100, dùng activity-run override) → **`2.3.4` tự động AVAILABLE ngay khi `2.3.3` COMPLETED** (xác nhận đúng quyết định "không cần checkpoint" ở §28.1 — cơ chế unlock hoạt động đúng với module không có `checkpointId`) → hoàn thành (rubric-ai thật 82/100) → `2.3.5` tự động AVAILABLE → hoàn thành (rubric-ai thật 88/100).
- **XP cuối:** 3350 (sau Level 2.2) → **5500** sau khi hoàn thành Level 2.3 — khớp đúng công thức: `3350 + (650 = tổng activity xp 5 module × 130 + 500 = 5×MODULE_COMPLETION_XP + 1000 LEVEL_COMPLETION_XP) = 5500`.
- Xác nhận không cần hoàn thành Hành Tinh 1 trước khi chơi Hành Tinh 2 (đúng logic `computeUnlockState` đã ghi ở §24.5/§25.5 — không có gate liên-planet).
- `/planet/hanh-tinh-2` (sau khi cho user test hoàn tất onboarding chọn Track) hiện đúng tên cả 5 module Level 2.3.
- Dọn user test khỏi Postgres thật sau khi verify.

**Kết luận: Hành Tinh 2 "Thực Chiến Cùng AI" hoàn tất cả 3 Level (2.1/2.2/2.3), 12 module, đủ activity type + checkpoint + code sandbox — chỉ còn huy hiệu Hành Tinh 2 (để dành, chưa thiết kế) trước khi coi Hành Tinh 2 xong 100%.**

## 29. Huy hiệu Hành Tinh 2 (thiết kế, 2026-07-11)

### 29.1 Bất cân xứng: tài liệu gốc chỉ đặt tên 2 huy hiệu cho 3 Level
`initial-document.md` §7.1 liệt kê đúng 2 huy hiệu cho Hành Tinh 2: 🤖 "AI Orchestrator", "Prompt Master" — trong khi Hành Tinh 2 có 3 Level (2.1/2.2/2.3), khác Hành Tinh 1 (3 Level ↔ 3 huy hiệu, ánh xạ 1:1 hoàn hảo). Đây không phải lỗi trỏ nhầm như các gap checkpoint trước (§25.1/§27.2) — bảng §7.1 tổ chức theo TỪNG HÀNH TINH (không phải từng Level), nên số lượng huy hiệu mỗi hành tinh không bắt buộc khớp số Level.

**Quyết định (main, tự quyết theo đúng chủ đích "tự động tiếp tục, không hỏi lại"):**
- **"Prompt Master"** → gắn `badgeId` vào module cuối **Level 2.1** (`2.1.4`) — khớp ngữ nghĩa hoàn hảo (Level 2.1 "Làm chủ Prompt & Sinh Test" DẠY chính xác kỹ năng prompt).
- **"AI Orchestrator"** → gắn `badgeId` vào module cuối **Level 2.3** (`2.3.5`) — đây cũng là module cuối CỦA CẢ HÀNH TINH, nên đóng vai trò huy hiệu "hoàn tất Hành Tinh 2" — ngữ nghĩa "điều phối AI" (Orchestrator) phù hợp với việc đã đi qua ĐỦ prompt → chiến lược/audit → automation/tool-building, tức đã "điều phối" AI xuyên suốt toàn bộ vòng đời QE, không chỉ 1 kỹ năng đơn lẻ.
- **Level 2.2 hoàn tất KHÔNG có huy hiệu riêng** (chỉ nhận XP + `LEVEL_COMPLETION_XP` như bình thường) — không bịa thêm 1 huy hiệu thứ 3 không có tên trong tài liệu gốc chỉ để khớp đủ "3 Level = 3 huy hiệu" như Hành Tinh 1 — tôn trọng đúng số lượng/tên huy hiệu tài liệu gốc đã liệt kê rõ ràng, không mở rộng phạm vi ngoài yêu cầu.

### 29.2 Implement + verify thật
Thêm 2 entry vào `src/content/badges.json` (`prompt-master` 🤖, `ai-orchestrator` 🎛️) + gắn `badgeId` vào `module-2.1.4.json`/`module-2.3.5.json`. `validate-content.mjs`: 44/44 OK (không đổi số file, chỉ sửa nội dung). `npm run check` (711/711) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật: 1 user chơi hết Level 2.1 → nhận đúng badge `prompt-master` ngay khi `2.1.4` COMPLETED (chưa có `ai-orchestrator`) → chơi hết Level 2.2 → vẫn chỉ có `prompt-master` (đúng — không có huy hiệu Level 2.2) → chơi hết Level 2.3 → nhận thêm đúng `ai-orchestrator`, badges cuối cùng = `["prompt-master", "ai-orchestrator"]`, `xp:5500` (không đổi so với §28.2 — badge không cộng thêm XP riêng, đúng cơ chế badge hiện có). Dọn user test sau khi verify.

**Hành Tinh 2 coi như hoàn tất 100% (nội dung + huy hiệu).**

## 30. Hành Tinh 3 "Chuyên Sâu & Dự Án" — Level 3.1 kickoff (thiết kế, 2026-07-11)

### 30.1 Khác biệt nguồn nội dung so với Hành Tinh 1/2
`docs/reference-analysis/QE-AI-analysis.md` (§7 Gaps, dòng ~273/318) tự ghi rõ: non-functional testing (performance/security/accessibility/compatibility) chỉ được NHẮC TÊN trong repo tham khảo, KHÔNG hề dạy sâu kỹ thuật/công cụ. Khác Hành Tinh 2 (map 1:1 vào skill đã phân tích sẵn), Level 3.1 phải soạn **100% nội dung mới** dựa trên kiến thức ISTQB/ngành phổ quát — giống cách Hành Tinh 1 được soạn, không phải "thích nghi" nguồn có sẵn.

### 30.2 4 module Level 3.1 — activity type dùng lại, không cần hạ tầng mới
- `3.1.1` Performance Testing: đào sâu đúng phần đã "gieo hạt" ở Hành Tinh 2 module `2.2.3` (chính module đó tự ghi "độ sâu đầy đủ sẽ học ở 1 hành tinh chuyên về sau" — đây chính là hành tinh đó). Dạy phân biệt Load/Stress/Spike/Soak testing, cấu trúc JMeter cơ bản (Thread Group/Sampler/Listener), 3 chỉ số cốt lõi đã học sơ ở 2.2.3 (response time/throughput/concurrent users) nay áp dụng cụ thể vào kịch bản JMeter thật. Activity: `reading` + `prompt-writer` (rubric-ai — dùng AI hỗ trợ soạn kịch bản JMeter cho tình huống Black Friday sale, tái dùng đúng kỹ năng 5-phần prompt đã học ở 2.1.1).
- `3.1.2` Security Testing: OWASP Top 10 (giới thiệu danh mục, đào sâu SQL Injection + XSS làm 2 ví dụ cụ thể vì đây là 2 loại phổ biến/dễ minh hoạ nhất bằng case study). Activity: `reading` + `case-study` (đúng gợi ý "Case study" trong bảng gốc — mirror mechanic đã dùng ở 1.1.5/2.2.2: cho 1 đoạn code/mô tả input xử lý, đánh dấu input nào là SQLi/XSS THẬT SỰ khai thác được vs input chỉ trông đáng ngờ nhưng vô hại).
- `3.1.3` Accessibility Testing: khái niệm WCAG cơ bản, kiểm thử cho người khiếm thị (screen reader, alt text, keyboard-only navigation, contrast ratio). Activity: `reading` + `quiz-mcq` (nhận diện vi phạm accessibility phổ biến).
- `3.1.4` Compatibility Testing: ma trận trình duyệt/thiết bị cần test dựa trên rủi ro (tái dùng tư duy risk-based đã học ở Level 2.2, áp dụng cho việc CHỌN trình duyệt/thiết bị thay vì chọn tính năng cần test). Activity: `reading` + `order-dnd` hoặc `quiz-mcq` (xếp hạng/chọn đúng tổ hợp trình duyệt-thiết bị ưu tiên test trước dựa trên % người dùng thật).

Không module nào trong Level 3.1 cần hạ tầng mới (không sandbox, không tool mới) — toàn bộ dùng lại 16 activity type đã có.

### 30.3 Checkpoint
Level 3.1 là Level ĐẦU của Hành Tinh 3 — áp dụng đúng logic đã xác nhận nhiều lần (§24.5/§25.5): không cần hoàn thành Hành Tinh 1/2 trước, module đầu (`3.1.1`) mặc định AVAILABLE trừ khi có `checkpointId` riêng. `initial-document.md` không liệt kê checkpoint cụ thể cho Level 3.1 (khác Hành Tinh 2 — bảng Level 3.1 chỉ có cột "Nội dung"/"Hình thức trong game", không có cột "Checkpoint" như Level 2.x) — quyết định: KHÔNG gắn `checkpointId` cho bất kỳ module nào trong Level 3.1, đúng theo cấu trúc bảng gốc (không bịa checkpoint khi tài liệu không yêu cầu).

### 30.4 Implement + verify thật
`qe-content` soạn 4 module theo đúng §30.2 — 100% nội dung mới (không có nguồn tham khảo), chất lượng đối chiếu tốt: `3.1.2` (Security) phân biệt đúng rõ ràng input "trông đáng ngờ" (prepared statement/React JSX auto-escape) vs "thật sự khai thác được" (nối chuỗi trực tiếp, `innerHTML` không encode) qua case study 7 tình huống; `3.1.4` (Compatibility) áp đúng tư duy risk-based đã học ở Level 2.2 vào việc chọn môi trường test, thứ tự `order-dnd` khớp đúng logic usage-share đã nêu trong lý thuyết. `theme` của `planet.json` chọn `"advanced"` (field tự do, không bị enum ràng buộc — xác nhận qua `PlanetMetaSchema`). `validate-content.mjs`: 50/50 OK. `npm run check` (711/711, không đổi) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật, 1 user HOÀN TOÀN MỚI (chưa chạm Hành Tinh 1/2): `3.1.1` **AVAILABLE ngay từ đầu** (đúng — không có checkpoint, không cần hoàn thành hành tinh khác trước). Chơi hết cả 4 module: `prompt-writer` (`3.1.1-a2`, kịch bản Black Friday) chấm bởi Claude thật **90/100 PASS**, nhận diện đúng cần cả Load VÀ Spike test — xác nhận rubric-ai thật sự đánh giá được việc CHỌN ĐÚNG LOẠI test, không chỉ đúng định dạng. `case-study` (`3.1.2-a2`, 7 issue) + `quiz-mcq` (`3.1.3-a2`) + `order-dnd` (`3.1.4-a2`) đều chấm đúng 100% với đáp án chuẩn. `xp` cuối: **1700** — khớp đúng công thức `300 (tổng activity xp 4 module: 100+90+60+50) + 400 (4×MODULE_COMPLETION_XP) + 1000 (LEVEL_COMPLETION_XP) = 1700`. `/map` hiện đúng "Hành Tinh 3"; `/planet/hanh-tinh-3` hiện đúng tên cả 4 module. Dọn user test sau khi verify.

## 31. Hành Tinh 3 Level 3.2 "Quản lý & Chiến lược nâng cao" (thiết kế, 2026-07-12)

### 31.1 Nguồn nội dung — cũng 100% mới
`QE-AI-analysis.md` không có bất kỳ nội dung nào về Test Management/QA Metrics/tối ưu chi phí AI/rủi ro AI (Hallucination/Bias) — soạn mới hoàn toàn, cùng cách tiếp cận §30.1.

### 31.2 4 module — ánh xạ activity type
- `3.2.1` Quản lý dự án kiểm thử (Test Management, "Mô phỏng: Lập kế hoạch test cho dự án 6 tháng"): dạy cấu trúc 1 test plan cấp dự án (khác test charter cấp tính năng đã học ở Level 2.2 — test plan cấp dự án bao gồm: phạm vi tổng thể, resource/nhân sự, lịch trình theo milestone, entry/exit criteria, rủi ro dự án). Activity: `reading` + `prompt-writer` (rubric-ai — mô phỏng lập kế hoạch test 6 tháng cho 1 dự án Toolshop giả định, dùng đúng khung test plan).
- `3.2.2` Đo lường & Báo cáo chất lượng (QA Metrics, "Dashboard: Phân tích defect density, test coverage"): dạy các chỉ số QA phổ biến (defect density, test coverage %, defect leakage, mean time to detect) và — quan trọng — nhắc lại đúng bài học đã học ở module `2.2.2` (Auditing Test Quality): coverage % cao không chứng minh test tốt, defect density thấp không tự động nghĩa là chất lượng cao (có thể do test ít/yếu). Activity: `reading` + `quiz-mcq` (multiple — cho 1 dashboard số liệu giả định, chọn đúng phát biểu diễn giải ĐÚNG ý nghĩa số liệu, loại các suy diễn sai phổ biến).
- `3.2.3` Tối ưu chi phí & Thời gian với AI ("Case study: Dùng AI để giảm 30% thời gian test"): tổng hợp lại các kỹ thuật AI-assisted đã học xuyên suốt Hành Tinh 2 (prompt, sinh test case/data, automation, phân tích bug) dưới góc nhìn ROI/hiệu quả — nhấn mạnh điểm cân bằng: tăng tốc bằng AI không được đánh đổi bằng giảm chất lượng kiểm chứng (verify vẫn bắt buộc). Activity: `reading` + `case-study` (given 1 tình huống đội áp dụng AI để giảm thời gian test, đánh giá đâu là áp dụng ĐÚNG cách [tăng tốc nhưng vẫn giữ bước verify] vs SAI cách [bỏ qua verify để đạt tốc độ, rủi ro thật]).
- `3.2.4` Đánh giá rủi ro khi dùng AI trong QE (AI Hallucination/Bias/Security, "Workshop: Phân tích tình huống AI tạo ra test sai"): tổng hợp toàn bộ các cảnh báo rải rác xuyên suốt khoá học (AI luôn tự tin dù sai — 2.3.2; AI viết test luôn xanh — 2.3.1; AI bịa hành vi — 2.1.2) thành 1 khung đánh giá rủi ro có hệ thống: Hallucination (AI bịa thông tin không có thật), Bias (AI thiên vị theo dữ liệu huấn luyện, có thể bỏ sót nhóm người dùng/trường hợp biên không phổ biến trong dữ liệu huấn luyện), Security (rủi ro lộ dữ liệu khi gửi cho AI bên thứ 3). Activity: `reading` + `prompt-writer` hoặc `case-study` (workshop phân tích 1 tình huống AI tạo test sai do 1 trong 3 loại rủi ro trên, xác định đúng loại rủi ro + đề xuất biện pháp giảm thiểu).

Không checkpoint (bảng gốc Level 3.2 không có cột Checkpoint, giống Level 3.1). Không badge (chưa thiết kế huy hiệu Hành Tinh 3).

### 31.3 Implement + verify thật
`qe-content` soạn xong, chất lượng đối chiếu tốt — đặc biệt `3.2.2` nối đúng lại bài học `2.2.2` (dashboard "đẹp" ẩn chứa đúng cái bẫy coverage/defect density y hệt audit test trực tiếp, chỉ khác tầng khái quát) với 1 bộ số liệu dashboard nội bộ nhất quán (coverage tổng 95% che giấu module Checkout 60% — module này lại đúng là nơi phát sinh cả 3 bug lọt production — 3 kết luận hợp lý/4 suy diễn quá đà, đều có căn cứ rõ ràng từ chính số liệu). `3.2.4` chọn kịch bản Bias (bộ test AI sinh 20+ case toàn tên tiếng Anh, thiếu hệ thống tên có dấu tiếng Việt) — lựa chọn hợp lý vì Hallucination và Security đã có ví dụ thực hành cụ thể ở `2.3.2` từ trước, còn Bias thì chưa. `validate-content.mjs`: 55/55 OK. `npm run check` (711/711, không đổi) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật: hoàn thành Level 3.1 rồi Level 3.2 với 1 user mới. `prompt-writer` (`3.2.1-a2`, test plan 6 tháng) chấm **83/100 PASS**; `quiz-mcq` (`3.2.2-a2`) + `case-study` (`3.2.3-a2`) chấm đúng 100%; `prompt-writer` (`3.2.4-a2`, phân tích rủi ro Bias) chấm **90/100 PASS**, AI xác nhận đúng nhận diện Bias + cơ chế + biện pháp cụ thể — xác nhận rubric-ai thật sự đánh giá được việc phân loại ĐÚNG 1 trong 3 loại rủi ro, không chỉ đoán tên. `xp` cuối: **3480** — khớp đúng công thức `1700 (sau Level 3.1) + 380 (tổng activity xp 4 module: 100+90+90+100) + 400 (4×MODULE_COMPLETION_XP) + 1000 (LEVEL_COMPLETION_XP) = 3480`. Dọn user test sau khi verify.

## 32. Hành Tinh 3 Level 3.3 "Đồ án Tốt nghiệp (Capstone)" (thiết kế, 2026-07-12)

### 32.1 Quyết định phạm vi: KHÔNG xây peer review, chỉ AI review
`initial-document.md` §4 mô tả module `3.3.2`: "Nộp bộ sản phẩm, được AI và peer review". Peer review (học viên chấm bài lẫn nhau) đòi hỏi hạ tầng XÃ HỘI hoàn toàn mới mà app hiện tại KHÔNG CÓ Ở BẤT KỲ ĐÂU: không có tính năng xem/tìm học viên khác, không có thông báo, không có UI nộp/chấm bài của người khác, không có cơ chế ghép cặp/kiểm duyệt. Xây dựng đầy đủ hệ thống này (matching, notification, review UI, chống lạm dụng/spam) là một tính năng xã hội quy mô lớn, KHÔNG tương xứng với phạm vi "curriculum content dùng hạ tầng game đã có" của phần còn lại dự án.

**Quyết định (main, tự quyết theo đúng chủ đích "tự động tiếp tục, không hỏi lại"):** Capstone dùng **AI review** (hạ tầng `rubric-ai` đã có, đã verify chắc chắn qua hàng chục lần dùng thật xuyên suốt Hành Tinh 2/3) làm cơ chế CHẤM DUY NHẤT cho V1. **Peer review dời sang tương lai, ghi rõ là tính năng CHƯA XÂY** (mirror cách "UI chọn AI Mentor toàn cục" đã dời ở Phase 4, §22.4) — không âm thầm bỏ qua, không giả vờ đã có.

### 32.2 3 module — không cần activity type mới
Đúng tinh thần "capstone tổng hợp mọi thứ đã học", cả 3 module dùng lại hoàn toàn các activity type đã có — không cần schema/hạ tầng mới:
- `3.3.1` "Capstone: Thiết kế Chiến lược Test cho Toolshop" — áp dụng lại kỹ năng test strategy/risk matrix (Level 2.2) cho MỘT tính năng Toolshop CHƯA từng dùng làm ví dụ xuyên suốt khoá học (vd trang hồ sơ người dùng/wishlist — tránh trùng lặp với Cart/Checkout/Search đã dùng nhiều lần). Activity: `prompt-writer` (rubric-ai, template Mission/Scope/Risks/Test types/Oracle y hệt `2.2.1-a3`).
- `3.3.2` "Capstone: Bộ sản phẩm kiểm thử hoàn chỉnh" — module DÀI nhất dự án, gồm 4 activity ứng với 4 yêu cầu của tài liệu gốc (Test Cases/Automation Script/Bug Report/dùng AI tăng hiệu suất), MỖI activity tái dùng đúng 1 type đã có: `testcase-writer` (test case cho đúng tính năng đã chọn ở 3.3.1), `code-sandbox` (**callback trực tiếp tới `2.3.1`** — viết 1 automation test thật, chạy thật trong sandbox, chứng minh "bắt được bug" đúng nguyên tắc đã học, không phải chỉ mô tả suông), `bug-report` (báo cáo 1 bug thật tìm được trong lúc test tính năng này), `prompt-writer` (mô tả đã dùng AI như thế nào để tăng hiệu suất trong suốt capstone — tự phản tư, rubric chấm tính CỤ THỂ của việc áp dụng, không chấp nhận trả lời chung chung).
- `3.3.3` (📌 bổ sung "Xây dựng Skill mới", "Đóng góp 1 quy trình mới thành skill cho repo") — callback trực tiếp `2.3.4` (`writing-qe-skills`) nhưng ở tầm CAPSTONE: yêu cầu học viên chọn 1 kỹ thuật KHÔNG PHẢI đã được dạy sẵn trong khoá học (khác `2.3.4-a2`, vốn chọn từ kỹ thuật ĐÃ học) — mà là 1 quan sát/kỹ thuật CỦA RIÊNG học viên rút ra được trong lúc tự làm capstone. Activity: `prompt-writer` (rubric-ai, cùng khung `2.3.4` nhưng rubric thêm 1 tiêu chí "kỹ thuật không trùng với bất kỳ skill nào đã dạy trong khoá học").

### 32.3 Checkpoint/badge
Không checkpoint (bảng gốc Level 3.3 không có cột Checkpoint). Không badge riêng (Hành Tinh 3 chưa thiết kế huy hiệu — để dành cùng lúc, xem §29 tiền lệ).

### 32.4 Implement + verify thật
`qe-content` chọn tính năng **Wishlist (Danh sách Yêu thích)** làm mạch xuyên suốt cả 3 module (xác nhận qua grep: chưa từng dùng làm ví dụ lặp lại trước đó, khác Cart/Checkout/Search/discount code đã dùng nhiều lần) — đúng tinh thần "1 tính năng duy nhất, không đổi ví dụ giữa chừng" của 1 đồ án capstone thật. `3.3.2-a2` (`code-sandbox`) viết đúng theo harness contract (`subjectUnderTest`, `assert()`) — tự trace tay xác nhận: starter code y nguyên (case biên còn comment) → cả 2 impl đều PASS (đúng — "test không catch được gì" phải bị chấm KHÔNG đạt); hoàn thành đúng case biên → PASS đúng ở impl đúng, FAIL đúng ở impl có bug (bắt được lỗi thật). `validate-content.mjs`: 59/59 OK. `npm run check` (711/711, không đổi) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật + Docker sandbox thật: hoàn thành Level 3.1+3.2 rồi Level 3.3. `prompt-writer` (`3.3.1-a2`, test charter Wishlist) chấm **82/100 PASS**. `code-sandbox` (`3.3.2-a2`) verify CẢ 2 chiều thật: nộp bài đầy đủ (2 assert) → sandbox thật trả `passed:true` (correctImplResult PASS, buggyImplResult FAIL đúng thông báo lỗi) → activity COMPLETED; nộp bài CHỈ có case đầu (case biên còn thiếu, y hệt starter gốc) → sandbox thật trả `passed:false` (cả 2 impl đều PASS, đúng — chứng minh không được gì) — xác nhận cơ chế "chứng minh test có thể FAIL" hoạt động đúng với nội dung MỚI (không phải chỉ với ví dụ gốc `2.3.1`). `prompt-writer` (`3.3.3-a2`, skill mini tự rút ra — ví dụ verify dùng "spotting-charter-scope-creep-mid-capstone", không trùng skill nào đã dạy) chấm **80/100 PASS**. `xp` cuối: **5520** — khớp đúng công thức `3480 (sau Level 3.1+3.2) + 740 (tổng activity xp 3 module: 200+400+140) + 300 (3×MODULE_COMPLETION_XP) + 1000 (LEVEL_COMPLETION_XP) = 5520`. `/planet/hanh-tinh-3` hiện đúng tên cả 3 module. Dọn user test sau khi verify.

**Hành Tinh 3 "Chuyên Sâu & Dự Án" hoàn tất nội dung: 3/3 Level, 11 module. Còn lại: huy hiệu Hành Tinh 3 (để dành), rồi Hành Tinh 4-6.**

## 33. Huy hiệu Hành Tinh 3 (thiết kế + implement + verify, 2026-07-12)

### 33.1 Cùng bất cân xứng như Hành Tinh 2 — áp dụng đúng tiền lệ §29
`initial-document.md` §7.1 đặt tên đúng 2 huy hiệu cho Hành Tinh 3: 🛡️ "Senior QE", "Security Guardian" — trong khi có 3 Level (3.1/3.2/3.3). Áp dụng đúng tiền lệ đã xác lập ở §29 (Hành Tinh 2): không bịa huy hiệu thứ 3.

- **"Security Guardian"** → gắn cuối **Level 3.1** (`3.1.4`, module cuối) — khớp ngữ nghĩa hoàn hảo: Level 3.1 có nguyên module `3.1.2` dạy Security Testing (OWASP/SQLi/XSS), "Guardian" (người bảo vệ) phù hợp trực tiếp với kỹ năng phát hiện lỗ hổng bảo mật.
- **"Senior QE"** → gắn cuối **Level 3.3** (`3.3.3`, module cuối CỦA CẢ HÀNH TINH — cũng là module cuối capstone) — "Senior QE" là danh xưng cấp bậc, xứng đáng nhất khi gắn với việc hoàn thành TOÀN BỘ 1 đồ án tốt nghiệp thật (chiến lược → sản phẩm cụ thể → tự đúc kết skill mới), không phải 1 kỹ năng đơn lẻ.
- **Level 3.2 không có huy hiệu riêng** — cùng lý do đã áp dụng cho Level 2.2: tôn trọng đúng số lượng/tên huy hiệu tài liệu gốc liệt kê, không mở rộng phạm vi.

### 33.2 Implement + verify thật
Thêm 2 entry `badges.json` (`security-guardian` 🛡️, `senior-qe` 🎖️) + gắn `badgeId` vào `module-3.1.4.json`/`module-3.3.3.json`. `validate-content.mjs`: 59/59 OK (không đổi số file). `npm run check` (711/711) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật: 1 user chơi hết Level 3.1 → nhận đúng `security-guardian` ngay khi `3.1.4` COMPLETED; hết Level 3.2 → vẫn chỉ 1 badge (đúng, không có badge Level 3.2); hết Level 3.3 → nhận thêm đúng `senior-qe`, badges cuối = `["security-guardian", "senior-qe"]`, `xp` không đổi so với lúc chưa gắn badge. Dọn user test sau khi verify.

**Hành Tinh 3 coi như hoàn tất 100% (nội dung + huy hiệu).**

## 34. Hành Tinh 4 "Kiến Trúc Hệ Thống" — Level 4.1 kickoff (thiết kế, 2026-07-12)

### 34.1 Bắt đầu "Phần 2: Hành Trình Kiến Trúc Sư"
`initial-document.md` §5 đánh dấu đây là ranh giới lớn trong roadmap ("NEXT STAGE") — nội dung chuyển từ "thực hành QE" sang "kiến trúc hệ thống cho khả năng kiểm thử". Không có nguồn tham khảo (đã grep xác nhận `QE-AI-analysis.md` không có gì về testability/test double/contract testing) — soạn 100% mới.

### 34.2 5 module Level 4.1 "Thiết kế cho khả năng kiểm thử" — ánh xạ activity type
- `4.1.1` Testability (Observability/Controllability, "Interactive: Đánh giá testability của 1 kiến trúc microservices"): dạy 2 trụ cột của testability — Observability (có quan sát được trạng thái/hành vi nội bộ hệ thống từ bên ngoài không — logs/metrics/traces) và Controllability (có điều khiển được trạng thái/input hệ thống để tạo ra tình huống cần test không — seed data, feature flag, time-travel). Activity: `reading` + `case-study` (mô tả 1 kiến trúc microservices, đánh giá từng đặc điểm CÓ/KHÔNG hỗ trợ testability tốt).
- `4.1.2` Test Hooks & Feature Toggles ("Case study: Thêm API endpoint `/test/reset-db`"): dạy cách thiết kế hệ thống có "cửa sau" AN TOÀN dành riêng cho test (endpoint reset state, feature toggle bật/tắt tính năng cho môi trường test) — kèm cảnh báo bảo mật: các hook này TUYỆT ĐỐI không được lộ ra production thật (mirror đúng tinh thần cảnh báo `ENABLE_DEV_LOGIN` đã ghi trong chính dự án này — một minh hoạ thực tế ngay trong hạ tầng QE-Learner). Activity: `reading` + `case-study`.
- `4.1.3` Test Double — Stub/Mock/Fake/Spy ("Game: Chọn Test Double phù hợp"): dạy phân biệt 4 loại (Stub: trả về giá trị cố định, không assert cách gọi; Mock: assert được CÁCH nó bị gọi — bao nhiêu lần, tham số gì; Fake: cài đặt thật nhưng đơn giản hoá — vd DB in-memory; Spy: ghi lại lời gọi thật trong khi vẫn cho hành vi thật chạy qua). Activity: `reading` + `quiz-match` (ghép mỗi tình huống cần test với đúng loại Test Double phù hợp nhất).
- `4.1.4` Contract Testing — Pact ("Thực hành: Viết contract test cho 1 service"): dạy vấn đề contract testing giải quyết (2 service độc lập deploy, integration test đầy đủ giữa chúng chậm/giòn — contract test xác minh "hợp đồng" giao tiếp mà không cần cả 2 service chạy cùng lúc, consumer-driven contract). Activity: `reading` + `testcase-writer` (mô tả 1 contract test giữa 2 service Toolshop giả định — KHÔNG thực thi qua sandbox, vì Pact cần 2 tiến trình + broker, vượt phạm vi harness đơn giản đã thiết kế cho `code-sandbox` ở §27.2).
- `4.1.5` (📌 bổ sung "Thiết kế hệ thống test data pipeline"): dạy pipeline sinh dữ liệu test tự động cho staging/production-like (nối lại đúng bài học `2.1.3` generating-test-data — 6 nhóm coverage — nay ở tầm HỆ THỐNG/pipeline, không phải 1 lần sinh thủ công). Activity: `reading` + `prompt-writer`.

Không checkpoint (bảng gốc Level 4.1 không có cột Checkpoint — mirror Hành Tinh 3). Không badge (Hành Tinh 4 chưa thiết kế huy hiệu).

### 34.3 Implement + verify thật
`qe-content` soạn xong `planet.json` (`theme:"architecture"`, planet THỨ 4 đầu tiên của dự án) + 5 module. `quiz-match` (`4.1.3-a2`) dùng 6 cặp (2 Stub + 2 Fake) nhưng mỗi `right` neo đúng danh từ riêng của `left` (email vs phí vận chuyển; database vs Redis) — không mơ hồ. `validate-content.mjs`: 66/66 OK. `npm run check` (711/711, không đổi) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật — **xác nhận lần đầu content loader nạp đúng HÀNH TINH THỨ 4**: user hoàn toàn mới → `4.1.1` AVAILABLE ngay (planet mới không có checkpoint, first-module-of-planet rule hoạt động đúng lần đầu với 4 planet cùng lúc). Chơi hết cả 5 module, `quiz-match` chấm đúng 100%, `rubric-ai` (`4.1.4-a2` contract test, `4.1.5-a2` test-data pipeline) gọi Claude thật trả điểm thấp (52/58) khi cố tình nộp câu trả lời sơ sài — đúng hành vi AI thật nghiêm túc (không phải bug), sau đó override qua `activity-run` (đúng thiết kế "server tin client") để hoàn tất verify chuỗi unlock. `xp` cuối: **1940** — khớp đúng công thức `440 (tổng activity xp 5 module: 90+90+60+100+100) + 500 (5×MODULE_COMPLETION_XP) + 1000 (LEVEL_COMPLETION_XP) = 1940`. `/map` hiện đúng "Hành Tinh 4"; `/planet/hanh-tinh-4` hiện đúng tên cả 5 module. Dọn user test sau khi verify.

## 35. Hành Tinh 4 Level 4.2 "Chiến lược Tự động hóa cấp doanh nghiệp" (thiết kế, 2026-07-12)

### 35.1 Quyết định phạm vi: module `4.2.3` KHÔNG dùng `code-sandbox`
Bảng gốc ghi `4.2.3` "Thiết kế Test Framework từ đầu" — "Code sandbox: Xây dựng framework template". Đây là chỗ dễ nhầm với chính `code-sandbox` đã xây cho `2.3.1`/`3.3.2` — NHƯNG bản chất khác hẳn: `code-sandbox` hiện tại được thiết kế HẸP có chủ đích (§27.2/§27.3) cho ĐÚNG 1 việc — chạy 1 hàm test đơn lẻ với 2 implementation (đúng/có bug) để chứng minh "test bắt được bug". "Xây dựng 1 framework template" (cấu trúc thư mục, base class Page Object, config, fixture...) là MÔ TẢ KIẾN TRÚC nhiều file/nhiều lớp, không phải 1 hàm đơn lẻ có thể chấm bằng harness `assert()` hiện tại — ép vào harness hẹp này sẽ méo mó bài học hoặc cần xây LẠI toàn bộ hạ tầng sandbox (mount nhiều file, cấu trúc thư mục thật) — vượt xa phạm vi đã chốt.

**Quyết định (nhất quán với cách đã xử lý Contract Testing ở §34.2):** `4.2.3` dùng `testcase-writer`/`prompt-writer` — MÔ TẢ cấu trúc framework (không thực thi), đủ cụ thể để 1 dev triển khai theo đúng, mirror đúng cách `4.1.4` (Pact) đã xử lý.

### 35.2 5 module — ánh xạ activity type
- `4.2.1` ROI Automation ("Workshop: Tính toán cost-benefit"): dạy công thức/tư duy quyết định KHI NÀO nên automation (không phải automation-mọi-thứ) — chi phí viết+bảo trì automation vs chi phí test tay lặp lại nhiều lần, tần suất chạy lại (regression thường xuyên → ROI automation cao; test 1 lần duy nhất → automation không đáng). Activity: `reading` + `prompt-writer` (workshop tính cost-benefit cho 1 dự án Toolshop giả định, yêu cầu SỐ LIỆU cụ thể không chỉ kết luận suông).
- `4.2.2` Chọn Framework ("Decision Tree: Chọn framework dựa trên yêu cầu dự án"): dạy tiêu chí chọn giữa Selenium/Cypress/Playwright (UI) và RestAssured (API) — ngôn ngữ team quen thuộc, tốc độ/độ ổn định, hỗ trợ trình duyệt/nền tảng, cộng đồng/tài liệu. Activity: `reading` + `quiz-mcq` hoặc `decision-table` (loại đã có sẵn từ Hành Tinh 1 — dùng đúng bản chất "decision tree" của bảng gốc: input là các tiêu chí dự án, output là framework phù hợp).
- `4.2.3` Thiết kế Test Framework ("Code sandbox" theo bảng gốc, nhưng xem §35.1 — dùng `testcase-writer` mô tả): cấu trúc 1 framework tối thiểu (Page Object base class, config đa môi trường, cơ chế fixture/setup-teardown, cấu trúc thư mục test theo module nghiệp vụ).
- `4.2.4` Test Data as Code trong CI/CD ("Thực hành: Tạo script seed database"): nối lại đúng bài học `4.1.5` (test-data pipeline) nhưng cụ thể hoá thành 1 SCRIPT SEED thật — Activity: `code-sandbox` THẬT (khác `4.2.3` — 1 script seed thường là 1 hàm/module thuần logic dữ liệu, testable được bằng harness đơn hàm hiện có, không phải kiến trúc nhiều lớp) — viết 1 hàm validate/transform dữ liệu seed (vd đảm bảo dữ liệu sinh ra không trùng khoá chính, đúng schema) và chứng minh test bắt được bug thật khi hàm generate sai.
- `4.2.5` Parallel Execution & Grid Testing ("Mô phỏng: Cấu hình Selenium Grid"): dạy khái niệm chạy test song song (giảm tổng thời gian CI) + rủi ro cần tránh (test không cô lập/chia sẻ state sẽ FLAKY khi chạy song song — đúng bài học đã có ở `writing-automation-tests`/checklist). Activity: `reading` + `prompt-writer`.

Không checkpoint (bảng gốc Level 4.2 không có cột Checkpoint). Không badge (chưa thiết kế).

### 35.3 Implement + verify thật
`qe-content` soạn xong. `4.2.2` dùng `decision-table` (3 điều kiện × 4 hành động, 8 rule) đúng bản chất "Decision Tree" của bảng gốc. `4.2.4-a2` (`code-sandbox` thật) viết đúng harness contract — tự trace tay xác nhận cả 2 chiều đều đúng trước khi báo cáo. `validate-content.mjs`: 72/72 OK. `npm run check` (711/711, không đổi) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật + Docker sandbox thật: hoàn thành Level 4.1 rồi 4.2. `code-sandbox` (`4.2.4-a2`) verify CẢ 2 chiều thật giống hệt cách đã làm ở `3.3.2`: bài đầy đủ (2 assert, bao gồm case trùng email) → sandbox thật PASS đúng impl đúng (dedupe giữ 1 bản ghi) + FAIL đúng impl có bug (không dedupe, giữ cả 2) → COMPLETED; bài chỉ có case không-trùng → sandbox thật trả KHÔNG ĐẠT (cả 2 impl đều PASS, đúng — chưa chứng minh được gì về khả năng dedupe). `xp` cuối: **3960** — khớp đúng công thức `1940 (sau Level 4.1) + 520 (tổng activity xp 5 module: 100+100+100+120+100) + 500 (5×MODULE_COMPLETION_XP) + 1000 (LEVEL_COMPLETION_XP) = 3960`. `/planet/hanh-tinh-4` hiện đúng tên cả 5 module. Dọn user test sau khi verify.

## 36. Hành Tinh 4 Level 4.3 "Performance & Scalability Architecture" (thiết kế, 2026-07-12)

### 36.1 Phát hiện: `4.3.1` trùng lặp thật với `3.1.1` trong chính tài liệu gốc
`initial-document.md` §4.3.1 ghi "Performance Testing Strategy – Load, Stress, Spike, Soak | Case study: Thiết kế kịch bản cho Black Friday sale" — GẦN NHƯ TRÙNG HOÀN TOÀN với `3.1.1` đã soạn ở Hành Tinh 3 (cùng 4 loại Load/Stress/Spike/Soak, cùng ví dụ Black Friday, cùng JMeter Thread Group). Đây là 1 trùng lặp THẬT trong chính cấu trúc curriculum gốc (không phải lỗi của quá trình soạn nội dung), tương tự các gap citation đã gặp trước (§25.1/§27.2) nhưng lần này là TRÙNG LẶP thay vì THIẾU.

**Quyết định (main, tự quyết theo đúng chủ đích "tự động tiếp tục, không hỏi lại"):** không lặp lại y hệt nội dung `3.1.1` — `4.3.1` ở Hành Tinh 4 (tầm "Kiến Trúc Hệ Thống") sẽ NÂNG TẦM: từ "thiết kế 1 kịch bản JMeter cho 1 endpoint" (đã học ở `3.1.1`) lên "quyết định KIẾN TRÚC để test performance đúng cho hệ thống PHÂN TÁN nhiều service" — vd: test tải ở tầng service đơn lẻ có thể "xanh" (mỗi service riêng lẻ chịu tải tốt) nhưng hệ thống THẬT vẫn sập khi tải đồng thời dồn qua nhiều service + message queue + database dùng chung — bài học kiến trúc: phải test tải Ở ĐÚNG TẦNG phản ánh luồng nghiệp vụ thật (end-to-end qua nhiều service), không chỉ từng service cô lập.

### 36.2 4 module — ánh xạ activity type
- `4.3.1` Performance Testing Strategy ở tầm kiến trúc phân tán (xem §36.1) — Activity: `reading` + `case-study` (đánh giá 1 kiến trúc microservices Toolshop giả định, mỗi service load test "xanh" riêng lẻ nhưng có 1-2 rủi ro thật ẩn ở tầng tương tác giữa các service khi tải đồng thời — callback trực tiếp `4.1.1` Testability/Observability).
- `4.3.2` Phân tích kết quả performance test (Throughput/Latency/Error Rate, "Dashboard: Chỉ ra bottleneck từ biểu đồ") — dạy đọc đúng 3 chỉ số + tìm bottleneck từ dữ liệu (vd latency tăng vọt khi throughput đạt ngưỡng X → nghẽn cổ chai ở đó). Activity: `reading` + `quiz-mcq` (cho 1 bộ số liệu dashboard giả định qua nhiều giai đoạn tải, chọn đúng kết luận về VỊ TRÍ bottleneck).
- `4.3.3` Giám sát ứng dụng — APM (Datadog/New Relic/Dynatrace, "Thực hành: Cài đặt và đọc metrics") — dạy khái niệm APM (theo dõi liên tục hiệu năng ứng dụng thật production, không phải chỉ lúc test) — distributed tracing (theo dấu 1 request xuyên qua nhiều service), alert theo ngưỡng. Activity: `reading` + `case-study` (đọc 1 trace/log APM giả định, xác định đúng service nào là điểm nghẽn thật).
- `4.3.4` Tối ưu hoá hiệu năng — Caching, DB indexing ("Workshop: Đề xuất giải pháp tối ưu") — dạy 2 kỹ thuật tối ưu phổ biến nhất + KHI NÀO dùng cái nào (cache: giảm tải truy vấn lặp lại cùng dữ liệu; index: tăng tốc truy vấn có điều kiện lọc/sắp xếp cụ thể) + cảnh báo đánh đổi (cache: dữ liệu có thể cũ/stale; index: tăng tốc độ đọc nhưng chậm ghi + tốn thêm dung lượng). Activity: `reading` + `prompt-writer` (đề xuất giải pháp tối ưu cụ thể dựa trên 1 bottleneck đã "phát hiện" ở `4.3.2`/`4.3.3`).

Không checkpoint (bảng gốc Level 4.3 không có cột Checkpoint). Không badge (Hành Tinh 4 chưa thiết kế huy hiệu — sẽ thiết kế sau khi đủ cả 3 Level, mirror Hành Tinh 2/3).

## 37. Huy hiệu Hành Tinh 4 (thiết kế, 2026-07-12)

### 37.1 Chỉ 1 huy hiệu được đặt tên cho 3 Level — khác Hành Tinh 2/3 (2 huy hiệu)
`initial-document.md` §7.1 chỉ đặt tên đúng **1** huy hiệu cho Hành Tinh 4: 🏗️ "Kiến trúc sư" — trong khi Hành Tinh 4 có **3** Level (4.1/4.2/4.3). Khác với Hành Tinh 2/3 (mỗi hành tinh có 2 huy hiệu được đặt tên cho 3 Level, một huy hiệu giữa chừng + một huy hiệu cuối hành tinh), Hành Tinh 4 chỉ có ĐÚNG 1 huy hiệu trong tài liệu gốc.

**Áp dụng nhất quán tiền lệ đã lập ở §29/§33 (không bịa thêm huy hiệu cho đủ số Level):** với chỉ 1 huy hiệu cho 3 Level, huy hiệu đó phải đại diện cho việc hoàn thành TOÀN BỘ hành trình — gắn vào module CUỐI CÙNG của Level CUỐI CÙNG (`4.3.4`, cũng là module cuối cùng của cả Hành Tinh 4), mirror đúng cách "ai-orchestrator"/"senior-qe" được gắn vào cuối hành tinh tương ứng của chúng. Tên "Kiến trúc sư" (Architect) phù hợp ngữ nghĩa nhất khi gắn với việc hoàn thành TRỌN VẸN "Hành Trình Kiến Trúc Sư" (tên phụ đề chính thức của Hành Tinh 4, xem §34.1) — từ testability/test double (4.1) qua chiến lược automation cấp doanh nghiệp (4.2) tới kiến trúc performance/scalability (4.3) — không phải một kỹ năng đơn lẻ nào riêng biệt.

Level 4.1 và 4.2 không có huy hiệu riêng — đúng số lượng/tên huy hiệu tài liệu gốc liệt kê, không mở rộng phạm vi.

### 37.2 Implement + verify thật
Thêm 1 entry `badges.json` (`kien-truc-su` 🏗️) + gắn `badgeId` vào `module-4.3.4.json`. `validate-content.mjs`: 77/77 OK (không đổi số file). `npm run check` (711/711) + `build` PASS.

Verify thật qua server standalone + Postgres thật: 1 user chơi hết cả 3 Level Hành Tinh 4 (4.1+4.2+4.3, 28 activity) → nhận đúng `kien-truc-su` ngay khi `4.3.4` COMPLETED (badge duy nhất, đúng lúc), `xp` không đổi so với lúc chưa gắn badge (5710). Dọn user test sau khi verify.

**Hành Tinh 4 coi như hoàn tất 100% (nội dung + huy hiệu).**

## 38. Hành Tinh 5 "AI Chuyển đổi & Innovation" — Level 5.1 "AI Strategy & Governance" (thiết kế, 2026-07-12)

### 38.1 Bắt đầu Hành Tinh 5 — planet thứ 5, chưa có nguồn tham khảo
`initial-document.md` §5 xếp Hành Tinh 5 vào "Phần 2: Hành Trình Kiến Trúc Sư" cùng Hành Tinh 4/6, vai trò "Principal QE / AI Innovator". Đã grep xác nhận `QE-AI-analysis.md` không có nội dung nào về AI strategy/governance/AI tooling nội bộ (fine-tune, agent, RAG) — soạn 100% mới, giống cách Hành Tinh 3/4 đã làm.

### 38.2 Phát hiện: `5.1.2` chồng lấn (không trùng hoàn toàn) với `3.2.4`
`initial-document.md` §5.1.2 ghi "Quản trị rủi ro AI trong QE (Hallucination, Bias, Data Privacy) | Case study: Đánh giá rủi ro cho AI testing tool" — dùng CHUNG khung 3 loại rủi ro (Hallucination/Bias/Security-Data Privacy) đã hệ thống hoá ở `3.2.4` (§31 DESIGN.md). Khác với trường hợp `4.3.1`/`3.1.1` (trùng lặp HOÀN TOÀN, phải nâng tầm để không lặp lại), đây là **chồng lấn khung khái niệm nhưng khác GÓC ĐỘ áp dụng**:
- `3.2.4` (đã soạn): PHẢN ỨNG với 1 sự cố CỤ THỂ đã xảy ra (vd một bộ test AI sinh ra đã thiếu case tiếng Việt) — người học phân loại rủi ro và đề xuất khắc phục SAU KHI quan sát hậu quả.
- `5.1.2` (module này): GOVERNANCE cấp tổ chức — đánh giá RỦI RO TIỀM ẨN của một CÔNG CỤ/vendor AI testing TRƯỚC KHI quyết định mua/triển khai toàn team (data retention policy của vendor, dữ liệu test có bị dùng để train lại model không, có audit log cho quyết định của AI không, vendor có công khai hạn chế/bias đã biết không) — một câu hỏi hoàn toàn khác ("có nên adopt tool này không, dựa trên hồ sơ rủi ro của nó" thay vì "sự cố này thuộc loại rủi ro gì").

**Quyết định:** dùng lại ĐÚNG 3 tên loại rủi ro đã học (Hallucination/Bias/Security) làm khung callback tường minh (nối lại `3.2.4`, không dạy lại từ đầu), nhưng toàn bộ nội dung mới tập trung vào bộ CÂU HỎI THẨM ĐỊNH VENDOR trước khi mua — không lặp lại bất kỳ tình huống/case cụ thể nào đã dùng ở `3.2.4`.

### 38.3 4 module Level 5.1 — ánh xạ activity type
- `5.1.1` Xây dựng chiến lược AI cho QE — tầm nhìn + lộ trình 1-3 năm ("Workshop: Trình bày chiến lược AI cho 1 công ty giả định"): dạy cấu trúc một AI strategy cấp tổ chức (khác hẳn tầm module/feature đã học) — hiện trạng (baseline: AI đang được dùng rời rạc, không nhất quán) → tầm nhìn (mục tiêu 1-3 năm) → lộ trình theo GIAI ĐOẠN (không phải "làm hết mọi thứ ngay năm 1") → rủi ro/chỉ số đo lường thành công. Activity: `reading` + `prompt-writer` (workshop soạn chiến lược AI 3 giai đoạn cho Toolshop giả định, rubric yêu cầu lộ trình theo THỜI GIAN cụ thể, không phải danh sách ước muốn không thứ tự).
- `5.1.2` Quản trị rủi ro AI (xem §38.2) — Activity: `reading` + `case-study` (đánh giá hồ sơ rủi ro của 1 AI testing tool giả định trước khi ký hợp đồng vendor — mỗi đặc điểm của vendor là RỦI RO THẬT cần cân nhắc hay một ĐIỂM MẠNH giúp giảm rủi ro).
- `5.1.3` Đánh giá và lựa chọn công cụ AI Testing ("Decision Matrix: So sánh 5 công cụ AI") — dùng `decision-table` đúng bản chất decision matrix của bảng gốc (mirror `4.2.2`). Điều kiện: loại ứng dụng cần test (web UI/API), có cần codeless (không cần biết code) không, có ưu tiên self-healing locator (tự sửa selector khi UI đổi) không, ngân sách doanh nghiệp lớn hay hạn chế. Dùng tên công cụ minh hoạ từ bảng gốc (Test.ai, Mabl, Functionize) mô tả ở mức ĐẶC ĐIỂM DÒNG SẢN PHẨM ổn định theo thời gian (codeless/self-healing/enterprise-scale) — không khẳng định chi tiết feature/giá cụ thể có thể đã lỗi thời.
- `5.1.4` Xây dựng AI Testing Playbook ("Nhiệm vụ: Soạn 1 playbook mẫu cho team") — dạy cấu trúc một playbook chuẩn hoá (Mục tiêu & phạm vi / Quy trình sử dụng AI trong QE / Tiêu chuẩn chất lượng đầu ra AI / Metric đo lường hiệu quả) — khác `4.1.1`-`4.3.4` (kỹ thuật cụ thể) ở chỗ đây là tài liệu QUẢN TRỊ cấp team, tổng hợp NHIỀU quyết định đã học (khi nào dùng AI, khi nào verify độc lập, rủi ro nào cần cảnh giác) thành 1 quy trình chuẩn có thể tái sử dụng. Activity: `reading` + `prompt-writer` (soạn playbook mẫu, template theo đúng 4 phần trên).

Không checkpoint (bảng gốc không có cột Checkpoint cho Hành Tinh 5, mirror Hành Tinh 3/4). Không badge (chưa thiết kế — sẽ làm sau khi đủ cả 3 Level, mirror Hành Tinh 2/3/4).

## 39. Hành Tinh 5 Level 5.2 "Xây dựng AI Tooling nội bộ" (thiết kế, 2026-07-12)

### 39.1 Quyết định phạm vi: 3/4 module dùng `testcase-writer` mô tả, KHÔNG thực thi hạ tầng thật
Bảng gốc §5.2 mô tả 4 hoạt động đều là "Thực hành"/"Project" thực thi thật: fine-tune LLM trên dataset thật, xây agent AI thật với LangChain, xây RAG pipeline thật từ Jira tickets. Cả 3 việc này đều cần hạ tầng vượt xa phạm vi harness đơn giản đã chốt cho `code-sandbox` (§27.2 — 1 hàm JS đơn lẻ chấm bằng `assert()`): fine-tune LLM cần GPU + training pipeline thật; agent AI với LangChain cần runtime đa bước gọi tool thật + có thể gọi ra API bên ngoài; RAG pipeline cần vector database + embedding service thật. Đây là quyết định NHẤT QUÁN với 2 tiền lệ đã lập: `4.1.4` (Contract Testing/Pact — cần 2 tiến trình + broker) và `4.2.3` (Test Framework — kiến trúc nhiều lớp/file) đều dùng `testcase-writer` để MÔ TẢ thiết kế thay vì thực thi.

**Quyết định:** `5.2.1`/`5.2.2`/`5.2.3` dùng `testcase-writer` — người học mô tả ĐỦ CHI TIẾT để một kỹ sư khác triển khai theo đúng (dataset curation + tiêu chí đánh giá cho fine-tune; kiến trúc tool/decision-loop/guardrail cho agent; chunking/embedding/retrieval flow cho RAG), không thực thi qua sandbox. Đây là LẦN ĐẦU TIÊN 3/4 module trong 1 Level cùng dùng `testcase-writer` mô tả (trước đây chỉ 1/5 module mỗi Level) — do đặc thù Level 5.2 tập trung vào hạ tầng AI nặng, không phải do đây là một "lối thoát" mặc định; `5.2.4` (thảo luận ưu/nhược điểm autonomous testing, không phải xây dựng) dùng `case-study` như bình thường.

### 39.2 4 module — ánh xạ activity type
- `5.2.1` Fine-tune LLM cho tác vụ QE đặc thù ("Thực hành: Fine-tune trên dataset bug report", xem §39.1) — dạy khi nào fine-tune đáng làm (khác prompt engineering — cần khi task quá đặc thù/lặp lại nhiều để prompt 5-phần không đủ chuẩn hoá được), cấu trúc dataset cần chuẩn bị (cặp input-output THẬT từ bug report lịch sử của chính tổ chức, không phải dữ liệu tổng quát), và cách đánh giá model đã fine-tune (so sánh với baseline chưa fine-tune trên tập test giữ riêng, không tự đánh giá bằng mắt). Activity: `reading` + `testcase-writer` (mô tả kế hoạch fine-tune: nguồn dataset, số lượng mẫu tối thiểu, tiêu chí đánh giá before/after).
- `5.2.2` Xây dựng Agent AI cho tự động hóa test ("Project: Xây dựng agent với LangChain") — dạy kiến trúc 1 agent AI QE cơ bản: tập hợp TOOL agent được phép gọi (vd chạy 1 test suite, đọc log lỗi, tạo bug ticket), vòng lặp quyết định (agent tự chọn tool nào để gọi dựa trên trạng thái hiện tại), và GUARDRAIL bắt buộc (agent KHÔNG được tự ý deploy/xoá dữ liệu production — mirror đúng tinh thần cảnh báo test hook an toàn đã học ở `4.1.2`). Activity: `reading` + `testcase-writer` (mô tả kiến trúc agent: danh sách tool, vòng lặp quyết định, guardrail).
- `5.2.3` RAG (Retrieval-Augmented Generation) cho QE ("Thực hành: Xây RAG pipeline từ Jira tickets") — dạy RAG giải quyết vấn đề gì (LLM không biết dữ liệu nội bộ/riêng tư của tổ chức — vd lịch sử bug ticket Jira — RAG cho phép LLM "tra cứu" dữ liệu đó trước khi trả lời, thay vì phải fine-tune lại mỗi khi dữ liệu đổi) — nối lại đúng khái niệm test-data pipeline đã học ở `4.1.5` nhưng áp dụng cho dữ liệu TRI THỨC (Jira tickets) thay vì dữ liệu TEST. Cấu trúc: ingest + chunk ticket → embedding → vector store → truy vấn tương đồng → ghép context vào prompt. Activity: `reading` + `testcase-writer` (mô tả pipeline: chiến lược chunk ticket, embedding, vector store, cách ghép kết quả truy vấn vào prompt).
- `5.2.4` Autonomous Testing — AI tự khám phá và test ứng dụng ("Demo + thảo luận: Ưu/nhược điểm") — khác 3 module trên (thảo luận, không xây dựng): dạy khái niệm autonomous testing (AI tự khám phá UI/API của ứng dụng, tự phát hiện luồng nghiệp vụ, tự sinh và chạy test mà không cần con người viết script trước) + đánh giá cân bằng ưu (phát hiện được luồng người viết script không nghĩ tới, tốc độ setup nhanh) và nhược (không hiểu Ý ĐỊNH nghiệp vụ thật — dễ báo "PASS" cho hành vi sai vì không biết đâu là đúng theo spec, khó kiểm soát/audit lại quyết định "test cái gì" của AI). Activity: `reading` + `case-study` (đánh giá 1 báo cáo pilot autonomous testing giả định — mỗi phát biểu là một RỦI RO THẬT cần cân nhắc hay một LỢI ÍCH THẬT).

Không checkpoint/badge (mirror Level 5.1).

## 40. Hành Tinh 5 Level 5.3 "Metrics & Measurement 4.0" (thiết kế, 2026-07-12)

### 40.1 Phân biệt với `3.2.2` (QA Metrics truyền thống) — không trùng lặp
`3.2.2` (§31 DESIGN.md) đã dạy 4 chỉ số QA TRUYỀN THỐNG (defect density, test coverage %, defect leakage, MTTD) với lăng kính hoài nghi khi đọc dashboard. `5.3.1`/`5.3.2` của Level này là một NHÓM CHỈ SỐ KHÁC hẳn — đặc thù cho THỜI ĐẠI AI, không tồn tại ở `3.2.2`: hiệu suất do AI mang lại (AI efficiency — thời gian tiết kiệm, tỷ lệ output cần sửa tay) và coverage/chất lượng RIÊNG của phần do AI tạo ra (test coverage AI-generated, tỷ lệ bug do AI phát hiện) — không phải bản lặp lại của defect density/MTTD. `5.3.1` callback thẳng `3.2.2` (giữ nguyên lăng kính hoài nghi khi đọc dashboard) nhưng áp dụng cho một bộ chỉ số hoàn toàn mới.

### 40.2 3 module — ánh xạ activity type
- `5.3.1` QE Metrics hiện đại — AI efficiency & test coverage AI-generated ("Workshop: Xây dựng dashboard metric mới") — dạy 1 bộ chỉ số MỚI đặc thù AI (khác hẳn 4 chỉ số truyền thống ở `3.2.2`, xem §40.1): AI efficiency (% thời gian tiết kiệm so với làm thủ công, tỷ lệ output AI cần sửa tay trước khi dùng — đã gieo mầm ở `5.1.1`/`5.1.4`) và test coverage AI-generated (coverage RIÊNG của phần test do AI sinh ra, tách biệt khỏi coverage do người viết — vì 2 loại có độ tin cậy khác nhau, không nên gộp chung 1 con số). Activity: `reading` + `prompt-writer` (workshop thiết kế 1 dashboard metric mới cho Toolshop, phải TÁCH BIỆT rõ metric AI-specific khỏi 4 chỉ số truyền thống đã có).
- `5.3.2` Measuring AI Effectiveness — tỷ lệ bug do AI phát hiện ("Case study: Phân tích dữ liệu thực tế") — dạy cách đọc ĐÚNG một bộ dữ liệu thật về hiệu quả AI trong phát hiện bug (áp dụng lại lăng kính hoài nghi từ `3.2.2`: tỷ lệ bug do AI phát hiện CAO không tự động nghĩa là AI "giỏi" — có thể vì AI chỉ chạy trên phần dễ, hay vì con người đã dừng tự tìm bug ở khu vực đó do ỷ lại vào AI). Activity: `reading` + `case-study` (đọc 1 bộ dữ liệu thật về tỷ lệ bug do AI/con người phát hiện qua nhiều sprint, phân biệt kết luận có căn cứ vs suy diễn quá đà).
- `5.3.3` Data-driven Decision Making trong QE ("Thực hành: Dùng AI để phân tích metrics và đề xuất chiến lược") — module TỔNG HỢP của cả Hành Tinh 5: dùng AI để phân tích 1 bộ metrics thật (kết hợp cả chỉ số truyền thống `3.2.2` và chỉ số AI-era `5.3.1`/`5.3.2`) rồi đề xuất ĐIỀU CHỈNH chiến lược AI đã soạn ở `5.1.1` dựa trên bằng chứng — đóng vòng lặp "chiến lược → đo lường → điều chỉnh dựa trên dữ liệu" đã nhắc tới ở lý thuyết `5.1.1` (Năm 3 — Đo lường ROI & tối ưu). Activity: `reading` + `prompt-writer` (soạn 1 prompt nhờ AI phân tích bộ metrics cho trước và đề xuất điều chỉnh chiến lược, PHẢI có căn cứ số liệu cụ thể, không kết luận suông).

Không checkpoint (mirror Level 5.1/5.2). Không badge module/level riêng — `initial-document.md` §7.1 chỉ đặt tên ĐÚNG 1 huy hiệu cho Hành Tinh 5 (🧠 "Nhà đổi mới AI"), sẽ gắn vào module cuối cùng (`5.3.3`) sau khi xác nhận cả 3 Level hoàn tất, mirror cách xử lý huy hiệu Hành Tinh 4 (§37).

## 41. Huy hiệu Hành Tinh 5 (thiết kế, 2026-07-12)

### 41.1 Áp dụng đúng tiền lệ §37 (Hành Tinh 4) — 1 huy hiệu cho 3 Level
`initial-document.md` §7.1 chỉ đặt tên ĐÚNG 1 huy hiệu cho Hành Tinh 5: 🧠 "Nhà đổi mới AI" (khớp đúng vai trò "AI Innovator" ở roadmap §5) — dù có 3 Level (5.1/5.2/5.3). Áp dụng nhất quán quyết định đã lập ở §37: gắn vào module CUỐI CÙNG của Level CUỐI CÙNG (`5.3.3`, cũng là module cuối cùng của cả Hành Tinh 5) — đại diện hoàn thành TRỌN VẸN hành trình "AI Chuyển Đổi & Innovation": từ chiến lược/quản trị (5.1) qua xây dựng tooling nội bộ (5.2) tới đo lường/data-driven decision making (5.3). Level 5.1/5.2 không có huy hiệu riêng.

### 41.2 Implement + verify thật
Thêm 1 entry `badges.json` (`nha-doi-moi-ai` 🧠) + gắn `badgeId` vào `module-5.3.3.json`. `validate-content.mjs`: 92/92 OK. `npm run check` (711/711) + `build` PASS.

Verify thật qua server standalone + Postgres thật: 1 user chơi hết cả 3 Level Hành Tinh 5 (5.1+5.2+5.3, 20 activity) → nhận đúng `nha-doi-moi-ai` ngay khi `5.3.3` COMPLETED, `xp` khớp công thức. Dọn user test sau khi verify.

**Hành Tinh 5 coi như hoàn tất 100% (nội dung + huy hiệu).**

## 42. Hành Tinh 6 "Lãnh đạo & Tư vấn" — Level 6.1 "Quality Culture & Organizational Change" (thiết kế, 2026-07-12)

### 42.1 Planet cuối cùng của roadmap chính — vai trò QA Manager/Architect
`initial-document.md` §5 xếp Hành Tinh 6 là planet CUỐI CÙNG trong roadmap chính (trước các DLC mở rộng), vai trò "QA Manager / Architect". Không có nguồn tham khảo (`QE-AI-analysis.md` không có nội dung về văn hoá tổ chức/change management/mentoring/vendor/tư vấn chiến lược) — soạn 100% mới.

### 42.2 Phân biệt `6.1.2` với `5.1.1` — không trùng lặp
`5.1.1` (§38 DESIGN.md) đã dạy cấu trúc NỘI DUNG một chiến lược AI (baseline/tầm nhìn/lộ trình/chỉ số) — trả lời câu hỏi "chiến lược nên VIẾT GÌ". `6.1.2` module này ở góc độ HOÀN TOÀN KHÁC: không phải nội dung chiến lược, mà là QUY TRÌNH CON NGƯỜI để ĐƯA chiến lược đó vào vận hành thật cho một team cụ thể — quản lý sự phản kháng/lo lắng của nhân sự khi thay đổi cách làm việc, nhịp độ giao tiếp, kế hoạch đào tạo, xử lý người hoài nghi/phản đối — trả lời câu hỏi "làm sao khiến CON NGƯỜI thật sự đi theo chiến lược đó". Callback rõ ràng: `6.1.2` dùng LẠI chiến lược AI dạng `5.1.1` làm ĐẦU VÀO, rồi dạy phần công việc quản lý thay đổi mà `5.1.1` chưa từng đề cập.

### 42.3 4 module — ánh xạ activity type
- `6.1.1` Xây dựng văn hoá chất lượng trong tổ chức ("Role-play: Thuyết phục leadership đầu tư QA") — dùng `roleplay-ai` (mirror `1.3.5` — cách xử lý mềm/kỹ năng giao tiếp, chấm bằng hoàn thành hội thoại chứ không chấm nội dung, đúng bản chất bài luyện kỹ năng mềm). Persona: một lãnh đạo hoài nghi giá trị đầu tư QA (chỉ nhìn QA như "chi phí", không phải "đầu tư"), scenario: thuyết trình xin ngân sách mở rộng đội QA, goals: dùng ngôn ngữ KINH DOANH (rủi ro tài chính/uy tín nếu thiếu QA) thay vì thuần kỹ thuật, có số liệu cụ thể, không chỉ nài nỉ suông.
- `6.1.2` Quản lý sự thay đổi (Change Management) khi áp dụng AI ("Case study: Lộ trình chuyển đổi cho team 20 người", xem §42.2) — Activity: `reading` + `case-study` (đánh giá 1 kế hoạch triển khai chiến lược AI cho 1 team 20 người giả định — mỗi hành động trong kế hoạch là một THỰC HÀNH CHANGE MANAGEMENT TỐT hay một RỦI RO THẬT có thể gây phản kháng/thất bại triển khai).
- `6.1.3` Mentoring & Coaching kỹ năng QE cho junior ("Simulation: Hướng dẫn người mới qua các tình huống") — dùng `roleplay-ai`. Persona: một QE junior mới vào nghề, gặp khó khăn cụ thể (vd không biết ưu tiên test case nào trước khi hết thời gian), scenario: buổi mentoring 1-1, goals: HƯỚNG DẪN bằng câu hỏi gợi mở để junior tự tìm ra hướng đi (coaching), KHÔNG đưa đáp án làm hộ ngay từ đầu — phân biệt rõ mentoring (đồng hành, đặt câu hỏi) với việc chỉ "làm hộ".
- `6.1.4` Talent Development — xây lộ trình phát triển cho team ("Workshop: Tạo competency matrix cho QA team") — Activity: `reading` + `prompt-writer` (soạn 1 competency matrix mẫu cho team QA — các trục năng lực cụ thể theo cấp độ Junior/Mid/Senior, không chung chung).

Không checkpoint (mirror Hành Tinh 3/4/5 — bảng gốc không có cột Checkpoint cho Hành Tinh 6). Không badge (chưa thiết kế — sẽ làm sau khi đủ cả 3 Level, mirror Hành Tinh 2-5).

## 43. Hành Tinh 6 Level 6.2 "Financial & Business Acumen" (thiết kế, 2026-07-12)

### 43.1 Phân biệt với 3 module đã có cùng chủ đề "tối ưu chi phí"/"ROI"
Level này có RỦI RO CHỒNG LẤN CAO NHẤT từ trước tới nay — 3/4 module tên nghe gần giống nội dung đã dạy. Cần phân biệt rõ TRƯỚC khi soạn:

- **`6.2.1` (Tối ưu hoá chi phí QE, cắt budget 30%) vs `3.2.3` (Tối ưu Chi phí & Thời gian với AI):** `3.2.3` là quyết định KỸ THUẬT ở tầm CÁ NHÂN/TÁC VỤ — có nên bỏ bước verify để AI chạy nhanh hơn không (câu trả lời luôn là KHÔNG, verify là bắt buộc). `6.2.1` là quyết định PHÂN BỔ NGÂN SÁCH ở tầm TỔ CHỨC — khi ngân sách QA bị cắt 30% thật sự, phải ưu tiên CHỌN cắt cái gì (công cụ ít dùng, vùng rủi ro thấp) và GIỮ cái gì (test vùng rủi ro cao/doanh thu) — một bài toán đánh đổi có nhiều lựa chọn đúng/sai khác nhau, không phải một nguyên tắc "luôn luôn đúng" duy nhất như `3.2.3`.
- **`6.2.2` (Calculating ROI of QE) vs `4.2.1` (Đánh giá ROI của Automation) vs `6.1.1` (thuyết phục leadership đầu tư QA):** `4.2.1` tính ROI ở tầm 1 QUYẾT ĐỊNH automation cụ thể (automate test case này hay không). `6.1.1` là bài luyện KỸ NĂNG GIAO TIẾP thuyết phục (roleplay, chấm bằng hoàn thành hội thoại, không chấm nội dung). `6.2.2` là bài toán TÍNH TOÁN + VIẾT một BUSINESS CASE hoàn chỉnh cho TOÀN BỘ chức năng QA (không phải 1 automation, không phải hội thoại) — công thức ROI cấp tổ chức (chi phí vận hành QA/năm vs giá trị phòng ngừa được — bug production tránh được × chi phí trung bình 1 bug lọt production), một tài liệu VIẾT RA có số liệu, khác cả 2 module kia về QUY MÔ và HÌNH THỨC đầu ra.
- **`6.2.4` (Tối ưu hoá test automation cost — cloud cost CI/CD) vs `4.2.5` (Parallel Execution & Grid Testing):** `4.2.5` dạy khái niệm chạy test song song + rủi ro FLAKY khi test không cô lập (góc độ kỹ thuật/chất lượng). `6.2.4` dùng lại đúng hạ tầng đó (Selenium Grid/CI parallel) nhưng nhìn qua lăng kính TÀI CHÍNH — chi phí cloud tăng vọt khi chạy quá nhiều node song song không cần thiết, cách tối ưu (spot instance, cache dependency, chỉ chạy full suite khi cần thay vì mọi lần commit) để giảm HOÁ ĐƠN cloud mà KHÔNG giảm giá trị kiểm thử thật.

### 43.2 4 module — ánh xạ activity type
- `6.2.1` Tối ưu hoá chi phí QE ("Case study: Cắt giảm budget 30% nhưng giữ chất lượng", xem §43.1) — Activity: `reading` + `case-study` (đánh giá 1 danh sách đề xuất cắt giảm ngân sách QA cụ thể của Toolshop — mỗi đề xuất là một CẮT GIẢM THÔNG MINH dựa trên rủi ro hay một CẮT GIẢM NGUY HIỂM đe doạ chất lượng thật).
- `6.2.2` Calculating ROI of QE ("Workshop: Xây dựng business case", xem §43.1) — Activity: `reading` + `prompt-writer` (soạn 1 business case hoàn chỉnh thuyết phục đầu tư cho TOÀN BỘ chức năng QA — công thức ROI cấp tổ chức, có số liệu cụ thể, khác cả `4.2.1` lẫn `6.1.1` về quy mô/hình thức).
- `6.2.3` Vendor Management — Thuê ngoài test, chọn vendor ("Role-play: Đàm phán hợp đồng với vendor") — dùng `roleplay-ai` (persona: đại diện vendor outsource testing, cố gắng chốt hợp đồng có điều khoản có lợi cho vendor — vd SLA mơ hồ, không có điều khoản báo cáo defect rõ ràng; goals: đàm phán được các điều khoản BẢO VỆ tổ chức mình — SLA đo được, quyền audit chất lượng, điều khoản thoát hợp đồng nếu chất lượng không đạt).
- `6.2.4` Tối ưu hoá Test Automation Cost ("Workshop: Tối ưu cloud cost cho CI/CD pipeline", xem §43.1) — Activity: `reading` + `prompt-writer` (đề xuất tối ưu chi phí cloud cho 1 pipeline CI/CD cụ thể của Toolshop đang chạy quá nhiều node song song không cần thiết, PHẢI giữ nguyên hoặc cải thiện tốc độ/độ tin cậy, không được đánh đổi bằng cách giảm coverage/bỏ bớt test thật).

Không checkpoint/badge (mirror Level 6.1).

## 44. Hành Tinh 6 Level 6.3 "Strategic Consulting & Roadmap" (thiết kế, 2026-07-12) — Level CUỐI CÙNG roadmap chính

### 44.1 Phân biệt `6.3.1` với `5.1.1` (AI Strategy) và `6.2.2` (Business Case ROI)
`6.3.1` "Xây dựng QA Strategy 3-5 năm" trông giống 2 module đã có nhưng PHẠM VI RỘNG HƠN hẳn cả hai — đây chính là bài học CAPSTONE tổng hợp của toàn bộ Hành Tinh 6 (và ngầm cả những bài học tài chính/con người trước đó):
- `5.1.1` chỉ giới hạn chiến lược cho việc DÙNG AI trong QE (1 mảng cụ thể), 1-3 năm.
- `6.2.2` chỉ là 1 bài toán TÀI CHÍNH (ROI) đơn lẻ, không phải toàn bộ chiến lược.
- `6.3.1` là chiến lược QA TOÀN DIỆN 3-5 năm cho CẢ MỘT TỔ CHỨC — bao gồm văn hoá chất lượng (`6.1.1`), phát triển năng lực con người (`6.1.4`), tài chính/ROI (`6.2.2`), và (nếu phù hợp) cả định hướng dùng AI (`5.1.1`) — như CÁC MẢNG CẤU THÀNH của một chiến lược lớn hơn, không lặp lại nội dung chi tiết của từng mảng mà tổng hợp chúng ở tầm cao nhất.

### 44.2 4 module — ánh xạ activity type
- `6.3.1` Xây dựng QA Strategy 3-5 năm cho 1 Tổ chức ("Project: Viết QA vision & roadmap", xem §44.1) — Activity: `reading` + `prompt-writer` (soạn 1 QA Strategy toàn diện 3-5 năm cho Toolshop, PHẢI đề cập đủ ít nhất 3 trụ cột — văn hoá/con người/tài chính — không chỉ 1 mảng đơn lẻ, có mốc thời gian theo giai đoạn).
- `6.3.2` Tư vấn Chuyển đổi số trong QE cho Khách hàng ("Role-play: Tư vấn cho CIO của 1 ngân hàng") — khác hẳn `6.1.1`/`6.1.2` (nội bộ tổ chức mình) — đây là TƯ VẤN CHO KHÁCH HÀNG BÊN NGOÀI (vai trò consultant độc lập, không phải nhân viên của tổ chức được tư vấn). Activity: `roleplay-ai` (persona: CIO một ngân hàng, thận trọng vì ngành tài chính có quy định nghiêm ngặt, cần tư vấn viên hiểu rõ ràng buộc compliance chứ không chỉ đề xuất công nghệ mới chung chung; goals: đặt câu hỏi đúng để hiểu bối cảnh khách hàng trước khi đề xuất, không áp đặt giải pháp một kích cỡ cho mọi tổ chức).
- `6.3.3` Xây dựng Center of Excellence (CoE) cho QA ("Workshop: Thiết kế tổ chức CoE") — dạy mô hình CoE: 1 nhóm trung tâm nhỏ đặt CHUẨN chung (playbook, competency matrix — callback `5.1.4`/`6.1.4`) cho nhiều team QA phân tán trong tổ chức lớn, không tự làm hết việc test mà đóng vai trò tư vấn/huấn luyện/audit chất lượng cho các team khác. Activity: `reading` + `prompt-writer` (thiết kế 1 tổ chức CoE mẫu — vai trò/chức năng/cách đo hiệu quả CoE, KHÔNG lặp lại nội dung competency matrix hay playbook đã học, chỉ tham chiếu chúng như thành phần).
- `6.3.4` Đo lường Maturity Level của QE ("Assessment: Đánh giá mức độ trưởng thành của 1 công ty") — dạy khái niệm mô hình trưởng thành CMMI/TMMi (nhiều CẤP ĐỘ từ ad-hoc/không quy trình tới tối ưu hoá liên tục dựa trên dữ liệu) — nhấn mạnh đây LÀ MỘT THANG ĐO KHÁCH QUAN dựa trên BẰNG CHỨNG THỰC HÀNH quan sát được, không phải cảm tính "chúng tôi làm khá tốt". Activity: `reading` + `case-study` (đọc hồ sơ thực hành QE của 1 công ty giả định, đánh giá từng bằng chứng có phản ánh ĐÚNG mức trưởng thành công ty tự nhận hay không).

Không checkpoint (mirror Level 6.1/6.2). Không badge module/level riêng — `initial-document.md` §7.1 chỉ đặt tên ĐÚNG 1 huy hiệu cho Hành Tinh 6 (👑 "Lãnh đạo chất lượng"), sẽ gắn vào module cuối cùng (`6.3.4`) sau khi xác nhận cả 3 Level hoàn tất, mirror cách xử lý huy hiệu Hành Tinh 4/5.

## 45. Huy hiệu Hành Tinh 6 (thiết kế, 2026-07-12) — HOÀN TẤT ROADMAP CHÍNH

### 45.1 Áp dụng đúng tiền lệ §37/§41 — 1 huy hiệu cho 3 Level
`initial-document.md` §7.1 chỉ đặt tên ĐÚNG 1 huy hiệu cho Hành Tinh 6: 👑 "Lãnh đạo chất lượng" (khớp đúng vai trò "QA Manager/Architect" ở roadmap §5) — dù có 3 Level (6.1/6.2/6.3). Áp dụng nhất quán quyết định đã lập ở §37/§41: gắn vào module CUỐI CÙNG của Level CUỐI CÙNG (`6.3.4`, cũng là module cuối cùng của cả Hành Tinh 6 VÀ của toàn bộ 6 Hành Tinh roadmap chính) — đại diện hoàn thành TRỌN VẸN hành trình "Lãnh Đạo & Tư Vấn": từ văn hoá tổ chức/con người (6.1) qua tài chính/kinh doanh (6.2) tới tư vấn chiến lược cấp cao nhất (6.3). Level 6.1/6.2 không có huy hiệu riêng.

### 45.2 Implement + verify thật
Thêm 1 entry `badges.json` (`lanh-dao-chat-luong` 👑) + gắn `badgeId` vào `module-6.3.4.json`. `validate-content.mjs`: 108/108 OK. `npm run check` (711/711) + `build` PASS.

Verify thật qua server standalone + Postgres thật + Claude thật: 1 user chơi hết cả 3 Level Hành Tinh 6 (6.1+6.2+6.3, 24 activity, gồm 3 lần gọi thật `roleplay/chat`) → nhận đúng `lanh-dao-chat-luong` ngay khi `6.3.4` COMPLETED, `xp` khớp công thức. Dọn user test sau khi verify.

**Hành Tinh 6 coi như hoàn tất 100% (nội dung + huy hiệu). Toàn bộ 6 Hành Tinh của roadmap chính (`initial-document.md` §5, trước các DLC mở rộng) đã hoàn tất nội dung + huy hiệu.**

## 46. Kiến trúc DLC — trang riêng `/dlc`, không thuộc bản đồ quỹ đạo (thiết kế, 2026-07-12)

### 46.1 Bối cảnh và các quyết định đã xác nhận với người dùng
`initial-document.md` §3.1/§5 chỉ liệt kê TÊN 3 DLC (không có bảng Level/Module chi tiết như 6 Hành Tinh chính):
- DLC 1: Ngành đặc thù (Banking, Healthcare, E-commerce, Games, Automotive)
- DLC 2: Data & AIOps (Test Analytics, AI Observability, Privacy Engineering)
- DLC 3: Chứng chỉ quốc tế (ISTQB Advanced, ISO 29119, Cloud Certification)

Đã xác nhận với người dùng 2 quyết định lớn trước khi thiết kế:
1. **Độ sâu nội dung:** nhẹ hơn 6 Hành Tinh chính — mỗi chủ đề con (vd "Banking") chỉ 1-2 module, không cần đủ 3-5 module/Level như core curriculum, vì DLC là "mở rộng theo nhu cầu" không phải bắt buộc.
2. **Vị trí UI:** trang riêng `/dlc` (danh sách/thẻ), KHÔNG gắn vào bản đồ quỹ đạo 6 hành tinh — lý do kỹ thuật phát hiện khi rà lại code: `PlanetMap` (`src/components/game/planet-map.tsx`) hard-code ĐÚNG 6 vị trí node (`NODE_POSITIONS`, dùng modulo 6) + `aria-label="Bản đồ 6 hành tinh"` + test khẳng định "renders exactly 6 planet nodes" — thêm hành tinh thứ 7 sẽ đè vị trí lên đúng hành tinh 1 mà không sửa UI này. Route riêng tránh phải sửa lại toàn bộ layout/test bản đồ đã ổn định qua 6 Hành Tinh, và đúng tinh thần "chơi tự do, không phải xong Hành Tinh trước mới mở" của DLC.

### 46.2 Content model — tái dùng NGUYÊN VẸN schema `Planet/Level/Module/Activity`, không thêm Zod type mới
Không cần schema mới: `Planet`/`Level`/`ModuleSchema`/`ActivitySchema` (`src/schemas/content.ts`) đã đủ hình dạng cần thiết (title/objective/theory/activities/xp) — tái dùng y hệt, chỉ đổi Ý NGHĨA tên gọi khi đọc code (planet → "DLC pack", level → "chủ đề ngành"). Lưu tại `src/content/dlc/<dlc-id>/planet.json` + `level-<n>/level.json` + `level-<n>/module-*.json`, đúng convention file hiện có (`scripts/new-module.mjs` mirror được).

**Namespacing bắt buộc:** id của mọi DLC module PHẢI có tiền tố phân biệt rõ với format `X.Y.Z` của 6 Hành Tinh chính (vd `dlc1-banking-1`, KHÔNG dùng số thuần) — vì `ModuleProgress`/`ActivityRun` (Prisma) dùng `moduleId` làm khoá tự do (string, không phải khoá ngoại) nên KHÔNG cần migration DB mới, chỉ cần đảm bảo không trùng id với module nào trong content graph chính.

**Loader:** thêm `getDlcGraph(): Planet[]` trong `src/lib/content/index.ts`, đọc từ `src/content/dlc/` (mirror `loadContentGraphFromDir` đã có cho `src/content/planets/`) — trả về MẢNG TÁCH BIỆT hoàn toàn khỏi `getContentGraph()`. Điều này đảm bảo: `computeUnlockState`/`evaluateBadges`/`computePlanetMapNodes` (dùng bởi `/map`, badge, unlock chain) KHÔNG BAO GIỜ nhìn thấy module DLC — loại trừ hoàn toàn rủi ro DLC vô tình ảnh hưởng tới bản đồ/huy hiệu/unlock chain của 6 Hành Tinh chính.

### 46.3 Reward model — CHỦ Ý đơn giản hơn hẳn 6 Hành Tinh chính
Quyết định rõ ràng (tránh mơ hồ khi implement): module DLC khi hoàn thành chỉ cộng ĐÚNG tổng XP của các activity đã định nghĩa trong content — KHÔNG có "module completion bonus" (+100), KHÔNG có "level completion bonus" (+1000), KHÔNG có huy hiệu, KHÔNG có checkpoint/gate. Lý do: DLC là nội dung bổ trợ tự do, không phải một vòng cung curriculum có cấu trúc "hoàn thành cả Level" — giữ mô hình thưởng đơn giản để không gây hiểu nhầm ý nghĩa "Level"/"huy hiệu" vốn đã gắn chặt với 6 Hành Tinh chính.

### 46.4 API mới — route riêng, KHÔNG tái dùng route chính
- `GET /api/dlc/state` — trả `getDlcGraph()` (qua `toClientSafeModule` y hệt route chính, để lọc `code-sandbox` secrets nếu dùng) + trạng thái hoàn thành mỗi module (`COMPLETED` nếu có `ModuleProgress.status === "COMPLETED"`, ngược lại luôn `AVAILABLE` — KHÔNG BAO GIỜ `LOCKED`/`COMING_SOON`, vì DLC không có gate).
- `POST /api/dlc/activity-run` — mirror cấu trúc route chính (advisory lock theo `userId`, lưu `ActivityRun`, tính `attempt` theo prior runs) NHƯNG bỏ hẳn: bước gate `computeUnlockState`/`ModuleNotWritableError` (luôn ghi được), `evaluateBadges`, level completion bonus. Chỉ: lưu `ActivityRun` → tính `decideActivityXp` (logic pass-lần-đầu-mới-cộng XP vẫn tái dùng nguyên — hợp lý, không có lý do bỏ) → upsert `ModuleProgress` (status COMPLETED khi mọi activity trong module đã pass ít nhất 1 lần, dùng lại `isModuleComplete` pure function có sẵn) → cộng `User.xp` đúng bằng XP activity vừa được (không cộng bonus nào) → trả state DLC mới.
- CẢ 2 route đều yêu cầu `await auth()` — 401 nếu chưa đăng nhập, giống mọi route khác trong `(game)`.

### 46.5 UI mới
- `src/app/(game)/dlc/page.tsx` — server component, gọi `getDlcGraph()` + tính trạng thái hoàn thành, hiển thị danh sách DLC pack → chủ đề → module (thẻ/list, có đánh dấu module đã hoàn thành) — KHÔNG có SVG quỹ đạo, không cần animation phức tạp như `PlanetMap`.
- `src/app/(game)/dlc/module/[id]/page.tsx` — tương tự `module/[id]/page.tsx` chính nhưng tra cứu qua `getDlcGraph()`/route DLC, KHÔNG có bước kiểm tra unlock (mọi module DLC luôn render được nếu tồn tại, 404 nếu không).
- **Tái dùng `ModulePlayerClient`** (không viết lại từ đầu — đây là ~250 dòng logic sequencing/feedback/summary đã test kỹ): tổng quát hoá 2 prop hiện đang hard-code cho hành tinh chính — `planetSlug` (dùng để build link "← Về trang hành tinh") đổi thành `backHref`/`backLabel` tuỳ chỉnh, và thêm prop `activityRunEndpoint` (mặc định `/api/progress/activity-run`, DLC truyền `/api/dlc/activity-run`). Đây là thay đổi tối thiểu, không đổi hành vi hiện tại của luồng chính (giá trị mặc định giữ nguyên contract cũ).
- `GameNav` (`src/components/game/game-nav.tsx`): thêm 1 link "DLC" vào mảng `LINKS`.
- `middleware.ts`: thêm `"/dlc/:path*"` vào `matcher`.

### 46.6 Phạm vi lần này
Chỉ implement hạ tầng (schema reuse/loader/API/UI/nav/middleware) + soạn nội dung DLC 1 "Ngành đặc thù" (5 chủ đề: Banking/Healthcare/E-commerce/Games/Automotive, mỗi chủ đề 1-2 module). DLC 2/3 làm ở bước sau, tái dùng nguyên hạ tầng này (chỉ cần thêm thư mục `src/content/dlc/dlc-2/`, `dlc-3/` + nội dung, không cần sửa code).

## 47. DLC 1 "Ngành Đặc Thù" — nội dung 5 chủ đề (thiết kế, 2026-07-12)

### 47.1 Cấu trúc file — mirror convention Hành Tinh, đúng §46.2
`src/content/dlc/dlc-1/planet.json` (id `dlc-1`, order 1 — DLC 2/3 sau này dùng order 2/3, cả 3 cùng hiện trên 1 trang `/dlc`) + 5 "Level" = 5 ngành (`level-1`..`level-5`, mỗi Level đúng 1 module — khớp lựa chọn "1-2 module/chủ đề" người dùng đã chọn, ở mức tối giản 1 module để giữ phạm vi nhẹ). Id module tiền tố `dlc1-<ngành>-1` (namespacing bắt buộc theo §46.2, không trùng format `X.Y.Z` của 6 Hành Tinh chính).

### 47.2 Phân biệt với nội dung đã có — mỗi ngành chọn góc độ CHƯA từng dạy
Toolshop (bối cảnh xuyên suốt cả game) BẢN THÂN đã là một sàn e-commerce — nguy cơ trùng lặp cao nhất nằm ở chủ đề E-commerce (checkout/cart/inventory/thanh toán đã dạy đi dạy lại hàng chục module). Đã chọn góc độ riêng cho từng ngành để không lặp lại:

- **Banking** — độ chính xác giao dịch tài chính TUYỆT ĐỐI (rounding/reconciliation — không sai dù 1 đồng) + audit trail/truy vết đầy đủ theo quy định — KHÁC `3.1.2` (OWASP/SQLi/XSS, lỗ hổng kỹ thuật) và KHÁC `6.3.2` (kỹ năng tư vấn CIO ngân hàng, không phải kiến thức domain).
- **Healthcare** — an toàn BỆNH NHÂN (life-critical — 1 lỗi phần mềm có thể gây hại sức khoẻ thật, mức độ nghiêm trọng cao hơn hẳn bug thương mại thông thường) + dữ liệu y tế nhạy cảm ở mức nghiêm ngặt hơn PII thông thường đã học (`2.3.2`).
- **E-commerce** — CHỌN CHỦ ĐÍCH 2 góc độ CHƯA từng dạy sâu (không lặp checkout/cart/inventory đã dùng làm bối cảnh Toolshop xuyên suốt game): (1) khuyến mãi/mã giảm giá CHỒNG LẤN (stacking) — nhiều mã cùng áp dụng, thứ tự tính toán ảnh hưởng kết quả cuối; (2) vòng đời HOÀN/ĐỔI TRẢ hàng (return/refund) — trạng thái phức tạp (hoàn tiền một phần, đổi hàng khác giá, hàng lỗi vs đổi ý).
- **Games** — hoàn toàn mới, chưa từng chạm: balance/economy tuning (tỷ lệ rơi vật phẩm/độ khó ảnh hưởng trải nghiệm, không phải bug kỹ thuật thuần), độ trễ nhạy cảm trong multiplayer, lưu game/save-corruption, kiểm thử in-app purchase.
- **Automotive** — hoàn toàn mới: an toàn tính mạng (functional safety, khái niệm ISO 26262 ở mức tổng quan — không cần chi tiết tuyệt đối chính xác từng điều khoản), truy xuất NGHIÊM NGẶT yêu cầu ↔ test case (traceability matrix — mỗi test case phải trỏ được về đúng 1 yêu cầu cụ thể).

### 47.3 5 module — ánh xạ activity type
- `dlc1-banking-1` — Activity: `reading` + `case-study` (đánh giá 1 quy trình xử lý giao dịch ngân hàng giả định — mỗi bước là RỦI RO THẬT về sai số/thiếu audit trail hay THỰC HÀNH ĐÚNG).
- `dlc1-healthcare-1` — Activity: `reading` + `case-study` (đánh giá 1 tính năng phần mềm y tế giả định — phân biệt rủi ro an toàn bệnh nhân thật với lo ngại không có căn cứ).
- `dlc1-ecommerce-1` — Activity: `reading` + `testcase-writer` (viết test case cho kịch bản mã giảm giá chồng lấn + hoàn/đổi trả hàng cụ thể của Toolshop).
- `dlc1-games-1` — Activity: `reading` + `case-study` (đánh giá 1 kế hoạch QA game giả định qua 4 khía cạnh balance/latency/save-corruption/in-app purchase).
- `dlc1-automotive-1` — Activity: `reading` + `testcase-writer` (viết test case có traceability rõ ràng — mỗi case trỏ về đúng 1 mã yêu cầu — cho 1 tính năng hệ thống hỗ trợ lái xe giả định).

Không checkpoint/badge/gate (đúng reward model §46.3).

## 48. DLC 2 "Data & AIOps" — nội dung 3 chủ đề (thiết kế, 2026-07-13)

### 48.1 Cấu trúc file — mirror DLC 1 (§47.1)
`src/content/dlc/dlc-2/planet.json` (id `dlc-2`, order 2 — cùng hiện trên `/dlc` với `dlc-1`) + 3 Level (mỗi Level = 1 chủ đề), mỗi Level đúng 1 module. Id module tiền tố `dlc2-<chủ-đề>-1`.

### 48.2 Phân biệt với nội dung đã có
- **Test Analytics** — dùng dữ liệu LỊCH SỬ (defect data, execution history) để CHỦ ĐỘNG dự đoán vùng rủi ro cao cần ưu tiên test (defect prediction) và phát hiện flaky test bằng phân tích thống kê (tỷ lệ pass/fail dao động qua nhiều lần chạy CÙNG một test, không do thay đổi code) — khác `3.2.2` (đọc dashboard hoài nghi các chỉ số CÓ SẴN) và `5.3.1`/`5.3.2` (chỉ số hiệu quả AI-era) — đây là ỨNG DỤNG PHÂN TÍCH DỮ LIỆU để chủ động hành động (ưu tiên/phát hiện), không phải đọc số liệu sẵn có.
- **AI Observability** — giám sát CHẤT LƯỢNG DỰ ĐOÁN của một MÔ HÌNH AI cụ thể theo thời gian trong production (model drift/data drift — mô hình từng hoạt động tốt có thể suy giảm khi phân phối dữ liệu đầu vào thực tế đổi khác so với lúc training) — khác `4.1.1` (observability HẠ TẦNG hệ thống nói chung: log/metrics/traces) và khác `5.3.1` (AI efficiency/chi phí) — đây là giám sát CHẤT LƯỢNG ĐẦU RA của 1 model cụ thể, không phải hạ tầng hay hiệu suất/chi phí.
- **Privacy Engineering** — kiểm thử CHỦ ĐỘNG xác minh cơ chế bảo vệ privacy THẬT SỰ hoạt động đúng (vd verify dữ liệu đã bị XOÁ hoàn toàn khỏi MỌI bản sao/backup khi có yêu cầu "quyền được quên"; verify dữ liệu đã ẩn danh hoá KHÔNG THỂ truy ngược lại danh tính gốc) — khác `2.3.2` (chỉ dạy sanitize dữ liệu TRƯỚC KHI gửi AI, một thao tác đơn lẻ) và khác Healthcare (`dlc1-healthcare-1`, dạy NHẬN DIỆN rủi ro PII y tế, không dạy cách TEST cơ chế bảo vệ) — đây là XÂY DỰNG TEST để xác minh cam kết privacy, không phải nhận diện rủi ro hay thao tác sanitize đơn lẻ.

### 48.3 3 module — ánh xạ activity type
- `dlc2-test-analytics-1` — Activity: `reading` + `case-study` (đánh giá 1 báo cáo phân tích dữ liệu test lịch sử giả định — mỗi kết luận là suy luận CÓ CĂN CỨ hay suy diễn quá đà, mirror lăng kính đã học ở `3.2.2`/`5.3.2` nhưng áp dụng cho dữ liệu defect-prediction/flaky-test mới).
- `dlc2-ai-observability-1` — Activity: `reading` + `case-study` (đọc 1 biểu đồ/log giám sát model AI qua nhiều tháng, phân biệt dấu hiệu drift THẬT với biến động bình thường).
- `dlc2-privacy-engineering-1` — Activity: `reading` + `testcase-writer` (viết test case xác minh 1 yêu cầu xoá dữ liệu "quyền được quên" đã thực sự xoá hết mọi bản sao).

Không checkpoint/badge/gate (đúng reward model §46.3).

## 49. DLC 3 "Chứng chỉ Quốc tế" — nội dung 3 chủ đề (thiết kế, 2026-07-13)

### 49.1 Cấu trúc file — mirror DLC 1/2
`src/content/dlc/dlc-3/planet.json` (id `dlc-3`, order 3) + 3 Level, mỗi Level 1 module. Id module tiền tố `dlc3-<chủ-đề>-1`.

### 49.2 Phân biệt với nội dung đã có
- **ISTQB Advanced** — kỹ thuật thiết kế test NÂNG CAO chưa từng dạy: pairwise/combinatorial testing (khi có NHIỀU tham số độc lập ảnh hưởng hành vi hệ thống, test đủ MỌI cặp tham số thay vì mọi tổ hợp — giảm số lượng test cần thiết mà vẫn bắt được phần lớn lỗi tương tác giữa 2 tham số) — khác EP/BVA nền tảng (`1.2.x`) và khác đánh giá maturity CMMI/TMMi đã dạy ở `6.3.4`.
- **ISO 29119** — cấu trúc PHÂN CẤP tài liệu test CHÍNH THỨC theo chuẩn quốc tế (Organizational Test Policy ở tầng CẢ TỔ CHỨC → Test Strategy ở tầng CHƯƠNG TRÌNH/DỰ ÁN LỚN → Test Plan ở tầng 1 dự án cụ thể — mỗi tầng trả lời câu hỏi khác nhau, tầng dưới phải NHẤT QUÁN với tầng trên) — khác test plan/test charter đã dạy (`2.2.1`/`3.2.1`, chỉ ở tầm 1 dự án/1 tính năng, chưa từng đặt trong bối cảnh phân cấp toàn tổ chức).
- **Cloud Certification** — kiểm thử KHẢ NĂNG PHỤC HỒI (resilience) trên hạ tầng cloud qua CHAOS ENGINEERING (chủ động gây lỗi có kiểm soát trong môi trường thật — vd tắt ngẫu nhiên 1 instance/1 khu vực (region) — để xác nhận hệ thống TỰ PHỤC HỒI đúng như thiết kế, không đợi sự cố thật xảy ra mới biết) — khác `6.2.4` (tối ưu CHI PHÍ cloud, không phải khả năng phục hồi khi có sự cố).

### 49.3 3 module — ánh xạ activity type
- `dlc3-istqb-advanced-1` — Activity: `reading` + `testcase-writer` (viết bộ test pairwise cho 1 tính năng có nhiều tham số độc lập của Toolshop, giảm số case so với test mọi tổ hợp mà vẫn bao phủ mọi cặp tham số).
- `dlc3-iso29119-1` — Activity: `reading` + `case-study` (đánh giá 1 bộ tài liệu test 3 tầng giả định của 1 tổ chức — mỗi cặp tầng có NHẤT QUÁN với nhau hay MÂU THUẪN).
- `dlc3-cloud-cert-1` — Activity: `reading` + `case-study` (đánh giá 1 kế hoạch chaos engineering giả định cho hệ thống Toolshop trên cloud — mỗi thử nghiệm là THỰC HÀNH AN TOÀN/CÓ GIÁ TRỊ hay RỦI RO THẬT khi thực hiện trên production).

Không checkpoint/badge/gate (đúng reward model §46.3).

---

## 50. Help/FAQ + Đa ngôn ngữ (i18n UI) + Tuỳ chỉnh hiển thị (thiết kế, 2026-07-13)

Yêu cầu người dùng (2026-07-13): sau loạt câu hỏi thật về cách mở khoá Hành Tinh 2, nhận ra cần (1) trang trợ giúp tự phục vụ, (2) đa ngôn ngữ, (3) tuỳ chỉnh font. Đây là 3 tính năng UI/UX cho toàn bộ app, không phải nội dung học — không đi qua pipeline content-schema/qe-content.

### 50.1 Quyết định phạm vi đã xác nhận với người dùng
- **i18n:** chỉ xây **hạ tầng + dịch UI chrome** (nav, nút, trang Help/FAQ, trang Settings) sang tiếng Anh. **KHÔNG dịch nội dung học** (90+ module JSON, rubric, persona roleplay-ai) — quá lớn, để dành sau theo nhu cầu. Hạ tầng phải đủ tổng quát để mở rộng dần (thêm key dịch mới không cần đổi kiến trúc).
- **Font settings:** lưu **localStorage** (không đổi Prisma schema/User table) — đơn giản, đúng nhu cầu cá nhân hoá hiển thị trên 1 thiết bị.

### 50.2 Help/FAQ — trang mới `/help`
- Route mới `src/app/(game)/help/page.tsx`, cùng nhóm bảo vệ với các trang game khác (thêm `/help/:path*` vào `middleware.ts` matcher) — tái dùng `GameNav`/layout hiện có, không cần trang public riêng.
- Link nav mới trong `GameNav` (`src/components/game/game-nav.tsx`): icon `HelpCircle` (lucide), đặt trước "Cài đặt".
- Nội dung 4 mục, dữ liệu là mảng TS tĩnh (không qua Zod content-schema vì đây là UI copy, không phải learning content chấm điểm):
  1. **Cách hoạt động** — vòng đời module (LOCKED/AVAILABLE/COMPLETED), XP, badge, checkpoint (Foundation Alert) — giải thích đúng cơ chế thật trong `computeUnlockState` (không mô tả sai lệch so với code).
  2. **Tổng quan nội dung** — 6 Hành Tinh + 3 DLC, mỗi hành tinh 1 dòng mô tả vai trò/chủ đề (khớp `initial-document.md` + `docs/PLAN.md`).
  3. **FAQ** — danh sách câu hỏi thật đã gặp (vd "Vì sao Hành Tinh 2 vẫn khoá dù xong Hành Tinh 1?" → giải thích checkpoint entry gate, không phải gate liên-hành-tinh).
  4. **Tips** — mẹo dùng nhanh (đổi track không mất tiến độ, BYOK AI key ở Settings, DLC không có gate nên chơi được ngay bất kỳ lúc nào).
- Toàn bộ string hiển thị đi qua `useT()` (xem §50.3) — đây là trang đầu tiên thử nghiệm dịch song ngữ đầy đủ.

### 50.3 i18n — context nhẹ tự viết, KHÔNG dùng next-intl
Quyết định kỹ thuật: **không** dùng `next-intl`/route-based `[locale]` — cấu trúc lại toàn bộ `src/app` thành `[locale]/...` là thay đổi lớn, rủi ro cao cho toàn bộ middleware/route đang chạy, không tương xứng với phạm vi "chỉ UI chrome" đã chốt. Thay vào đó:
- `src/lib/i18n/dictionaries.ts` — 2 dictionary phẳng `vi`/`en` (Record<string, string>), key dạng `nav.map`, `help.title`, `settings.display.fontSize`, v.v.
- `src/lib/i18n/context.tsx` — `LanguageProvider` (client, đặt trong root layout bọc `children`) + hook `useT()` trả về hàm `t(key)` tra dictionary theo locale hiện tại (fallback `vi` nếu thiếu key — không bao giờ crash/hiện key thô).
- Locale lưu `localStorage` key `qe-locale` (`"vi" | "en"`, mặc định `"vi"`). Không cần inline script chặn FOUC như theme (lệch ngôn ngữ 1 nhịp render không gây giật hình ảnh như sai màu dark/light) — `LanguageProvider` đọc localStorage trong `useEffect`, re-render 1 lần sau mount.
- Toggle nhanh trong `GameNav`: `LanguageToggle` (mirror `ThemeToggle` — nút "VI"/"EN"), đặt cạnh `ThemeToggle`. Kiểm soát đầy đủ hơn (nếu cần sau này) ở `/settings`.
- Phạm vi dịch đợt này: `GameNav`, trang `/help` (toàn bộ), 2 section mới ở `/settings` (§50.4). KHÔNG đụng tới: landing/marketing, auth pages, nội dung học, các trang game khác (map/planet/module/profile) — giữ nguyên tiếng Việt, dịch dần về sau khi có nhu cầu (đúng quyết định "làm UI trước").

### 50.4 Tuỳ chỉnh hiển thị — font size + font family
Mirror pattern `theme-toggle.tsx`/`theme-script.ts` đã có (tránh FOUC bằng inline script set attribute lên `<html>` trước paint):
- `src/components/game/display-script.ts` — `displayInitScript()`, đọc 2 key localStorage `qe-font-scale` (`"sm"|"md"|"lg"|"xl"`, mặc định `"md"`) và `qe-font-family` (`"default"|"accessible"`, mặc định `"default"`), set `data-font-scale`/`data-font-family` lên `<html>` — gọi từ `<script>` trong `root layout.tsx` giống `themeInitScript()`.
- CSS mới trong `globals.css`: `html[data-font-scale="sm"] { font-size: 87.5%; }` / `"lg"` → `112.5%` / `"xl"` → `125%` (mặc định 100%, không cần rule cho `"md"`) — toàn bộ app dùng đơn vị `rem` (Tailwind mặc định) nên cascade tự động, không cần sửa từng component.
- Font family thứ 2 "Dễ đọc hơn": thêm `next/font/google` **Atkinson Hyperlegible** (font thiết kế cho khả năng đọc/accessibility) vào `layout.tsx` như biến `--font-accessible`, CSS `html[data-font-family="accessible"] body { font-family: var(--font-accessible), sans-serif; }`.
- UI điều khiển: section **"Ngôn ngữ"** trong `/settings` (2 pill VI/EN, đồng bộ với `LanguageToggle` ở nav qua cùng context/localStorage key). Font size/family KHÔNG còn ở `/settings` — đã chuyển xuống thanh bottom bar, xem §50.6.

### 50.5 Không đổi
Không migration Prisma, không API route mới (mọi state ở localStorage/client context), không đổi `computeUnlockState`/badge/XP — 3 tính năng thuần UI/UX, không chạm game engine hay nội dung học.

### 50.6 Font size/family chuyển ra thanh bottom bar (thiết kế, 2026-07-15)
Yêu cầu người dùng: điều chỉnh cỡ chữ/kiểu chữ phải có hiệu lực ngay từ màn hình chính, không cần vào `/settings` trước. Quyết định: **chuyển hẳn** (không giữ bản sao) 2 control này từ `/settings` xuống 1 thanh cố định ở đáy màn hình, hiện trên MỌI trang `(game)` — mirror `GameNav` ở đầu trang nhưng đặt `fixed inset-x-0 bottom-0`.
- Logic đọc/ghi `localStorage` (trước đây nằm thẳng trong `DisplaySettingsForm`) tách ra hook dùng chung `src/components/game/use-display-prefs.ts` (`useDisplayPrefs()`) — không đổi hành vi, không đổi 2 key `qe-font-scale`/`qe-font-family`, không đổi `displayInitScript()` (vẫn set attribute trước paint y hệt, không có FOUC).
- `src/components/game/display-quick-bar.tsx` (`DisplayQuickBar`) — thanh ngang gọn (4 nút cỡ chữ + 2 pill font), dùng `useDisplayPrefs()`, `role="toolbar"`, dịch qua `useT()` y hệt bản cũ.
- `src/app/(game)/layout.tsx` — render `<DisplayQuickBar />` sau `<main>` (cùng cấp `GameNav`, không phải bên trong 1 trang cụ thể nào — có mặt xuyên suốt mọi trang `(game)` kể cả `/help`/`/dlc`/`/module/[id]`...); thêm `pb-24 sm:pb-20` vào `<main>` để nội dung không bị thanh che ở cuối trang.
- Xoá `DisplaySettingsForm`/test tương ứng (không còn nơi nào dùng) — `/settings` giờ chỉ còn section "Ngôn ngữ" cạnh "Track học tập"/"AI của bạn".

## 51. Dịch nội dung học (content) sang tiếng Anh (thiết kế, 2026-07-15)

Yêu cầu người dùng (2026-07-15): mở rộng phạm vi §50.1 (khi đó chủ đích chỉ làm UI chrome) sang dịch toàn bộ nội dung học — 86 module + planet/level/badge/checkpoint — vì đây là phần lớn nhất và có giá trị nhất với người học không tiếng Việt.

### 51.1 Vấn đề kỹ thuật phải giải quyết trước: locale không tới được server component
`LanguageProvider` (§50.3) chỉ lưu locale ở `localStorage`, đọc trong `useEffect` phía client. Nhưng content học được load ở **server component** (`src/app/(game)/module/[id]/page.tsx` và tương tự cho map/planet/dlc) TRƯỚC khi hydrate — server không có cách nào biết locale hiện tại của user nếu chỉ dựa vào `localStorage`. Quyết định: `setLocale()` ghi thêm 1 cookie `qe-locale` (song song `localStorage`, cùng giá trị, `path=/`, `max-age` ~1 năm) — server component đọc locale qua `next/headers` `cookies()` trước khi gọi loader. Không thay `localStorage` bằng cookie hoàn toàn (giữ nguyên hành vi §50.3 cho phần UI-chrome đã chạy ổn định) — 2 nơi lưu trùng giá trị, cookie chỉ phục vụ mục đích mới (server-side).

### 51.2 Không đổi file tiếng Việt hiện có — overlay sidecar `.en.json`
Quyết định kiến trúc cốt lõi: **không sửa 133 file JSON tiếng Việt đang chạy**. Mỗi file có thể có 1 file overlay tiếng Anh nằm CẠNH nó, cùng tên + hậu tố `.en`:
- `module-1.1.1.json` → `module-1.1.1.en.json`
- `level.json` → `level.en.json`, `planet.json` → `planet.en.json`
- `badges.json` → `badges.en.json`, `checkpoints/<id>.json` → `checkpoints/<id>.en.json`

File overlay là **JSON tự do, không bắt buộc đầy đủ field** — chỉ chứa field cần dịch (title/prompt/objective/options[].text/...), các phần tử trong mảng khớp bằng `id` sẵn có trong schema (`options[].id`, `cards[].id`, `pairs[].id`...); với mảng string thuần không có `id` (`objective`, `conditions`, `actions`, `goals`, `template`, `requiredFields`) khớp theo VỊ TRÍ (index) — file overlay phải giữ đúng thứ tự/số lượng phần tử của file gốc cho các mảng này. Không có overlay = tự động fallback nguyên trạng tiếng Việt cho file đó — dịch dần từng file, không phải "tất cả hoặc không gì".

**Không tạo Zod schema riêng cho overlay.** Thay vào đó: merge generic (đệ quy, theo `id`/index như trên) rồi validate KẾT QUẢ ĐÃ MERGE bằng chính schema hiện có (`ModuleSchema`/`LevelMetaSchema`/`PlanetMetaSchema`/`BadgeDefinitionSchema`/`CheckpointQuizSchema`) — đảm bảo bản tiếng Anh vẫn là 1 content hợp lệ mà không cần viết thêm 16 schema overlay cho 16 activity type. Hạn chế đã biết: nếu overlay có field/id không khớp gì trong file gốc, merge chỉ ÂM THẦM bỏ qua (không lỗi) — không phát hiện qua schema validation, chỉ phát hiện khi review bằng mắt/chơi thử UI.

### 51.3 Giới hạn phạm vi (v1)
- `theory`/`scenario`/`body` dạng `MdxRef` chỉ dịch được khi `source: "inline"` (giá trị nằm thẳng trong JSON); nếu module nào dùng `source: "file"` (MDX riêng), overlay không áp dụng được cho phần đó ở v1 — kiểm tra thực tế lúc implement, nếu gặp thì để nguyên tiếng Việt và ghi chú. (Kiểm tra thực tế 2026-07-15: không có module nào dùng `source: "file"` trong toàn bộ nội dung hiện có.)
- Không đổi grading/id/xp/correct — overlay chỉ chứa text, logic chấm điểm không phân biệt locale (đã đúng theo thiết kế vì id/correct/xp là data, không phải overlay field).
- **`subjectCorrectImpl`/`subjectBuggyImpl` (đáp án chấm điểm `code-sandbox`, server-only) KHÔNG dịch** — không bao giờ tới client nên dịch không có tác dụng UI, chỉ tăng rủi ro vô ích khi sửa code chấm điểm.

### 51.3.1 Cập nhật 2026-07-17: dịch `code-sandbox.starterCode` (đảo ngược giới hạn ban đầu)
Theo yêu cầu người dùng, mở rộng dịch thêm `starterCode` (client-facing) cho 3 module có activity `code-sandbox` (`2.3.1-a2`, `3.3.2-a2`, `4.2.4-a2`) — trước đó (§51.3 gốc) cố tình bỏ qua field này vì rủi ro làm hỏng code khi dịch. Chỉ dịch phần TEXT trong code (comment `//`, chuỗi message thứ 2 trong `assert(dieu_kien, "thong_bao_loi")`) — **giữ nguyên 100% logic/biểu thức/tên biến/dữ liệu test** (số liệu, `productId`, email literal...). Verify bắt buộc qua Docker sandbox thật (không chỉ JSON.parse) vì đây thuộc nhóm rủi ro cao theo CLAUDE.md (Docker runtime) — xem nhật ký PLAN.md.

### 51.4 Loader/accessor nhận thêm tham số `locale`
`src/lib/content/loader.ts`: mọi hàm `load*` nhận thêm `locale: Locale = "vi"`; khi `"en"`, đọc thêm file `.en.json` sidecar (thiếu file → coi như overlay rỗng, không lỗi) rồi merge trước khi validate. `src/lib/content/index.ts`: `getContentGraph(locale)`/`getDlcGraph(locale)`/`getBadgeDefinitions(locale)`/`getCheckpointQuiz(id, locale)` truyền `locale` xuống loader. Thêm helper server-only `getRequestLocale()` (đọc cookie `qe-locale` qua `cookies()`, fallback `"vi"` nếu thiếu/giá trị lạ) dùng chung ở mọi page.tsx cần render content học.

### 51.5 Rollout nội dung — theo từng Hành Tinh/DLC, không phải 1 lần

Dịch nội dung (qua agent `qe-content`) triển khai theo đợt, bắt đầu bằng Hành Tinh 1 làm pilot để xác nhận chất lượng thuật ngữ QE (chuẩn ISTQB tiếng Anh) + luồng UI trước khi tiếp tục 5 Hành Tinh + 3 DLC còn lại. Tiến độ dịch theo dõi ở `docs/PLAN.md` (không tính là "xong" tới khi đủ 100% file có overlay `.en.json`).

## 52. UX quiz: xem lại context, badge điểm màu, random đáp án, thẻ tô màu theo trạng thái (thiết kế, 2026-07-18)

Yêu cầu người dùng, đã chốt phạm vi qua AskUserQuestion (xem PLAN.md nhật ký 2026-07-18). 4 phần độc lập, chia 2 batch qe-dev để tránh đụng file:

### 52.1 Badge điểm số màu theo ngưỡng — `src/lib/score-tier.ts` + `src/components/game/score-badge.tsx`
4 mức (2 mốc người dùng cho: 100%=xanh, <80%=vàng; 2 mốc còn lại tự chọn hợp lý):
- 100 → **perfect**, emerald, icon `CheckCircle2` (tích xanh)
- 80–99 → **great**, sky/teal
- 50–79 → **pass**, amber (đúng như yêu cầu "vàng cho dưới 80%")
- 0–49 → **needs-work**, rose/red

Dùng ở: `SummaryScreen` (module-player-client.tsx, điểm = TRUNG BÌNH `records[activityId].lastResult.score` trên toàn bộ `module.activities` — hợp lệ vì player không bao giờ auto-skip activity đã pass, nên tới `summary` là đã có record cho mọi activity), kết quả Checkpoint (`checkpoint-client.tsx`, thay text điểm hiện tại), badge điểm trên Planet Map (§52.4).

### 52.2 Random đáp án thật, không dùng hash cố định — `src/hooks/use-shuffled-on-mount.ts`
Quyết định người dùng: chỉ random **thứ tự đáp án/lựa chọn** (không random thứ tự câu hỏi), và random lại **mỗi lần làm lại** (không cố định theo seed).

Rủi ro đã biết (comment cũ trong `quiz-match.tsx`): `Math.random()` chạy trong lúc render gây lệch hydration SSR/CSR vì server render 1 giá trị, client hydrate render giá trị khác. Giải pháp chuẩn: hook trả về thứ tự GỐC (khớp SSR) ở lần render đầu, rồi `useEffect` (chỉ chạy client, sau mount) mới xáo trộn bằng Fisher–Yates và `setState` — 1 lần re-render ngay sau mount, không lệch hydration.

Áp dụng: `quiz-mcq.tsx` (options), `checkpoint-client.tsx` (options của từng câu, xáo độc lập từng câu), `case-study.tsx` (2 lựa chọn `CLASSIFICATION_OPTIONS`, xáo độc lập từng issue), `quiz-match.tsx` (thay hẳn `hashString`/hash cố định bằng hook này cho `rightOptions`). Việc này XOÁ bỏ quyết định cũ "không dùng Math.random" của quiz-match — chấp nhận vì người dùng đã yêu cầu random thật, và pattern shuffle-on-mount vẫn giữ an toàn hydration.

Task cho qe-dev: rà lại test hiện có của 4 component trên — test nào assert theo VỊ TRÍ/thứ tự option (không phải theo text/id) sẽ vỡ, cần sửa.

### 52.3 Thẻ tô màu theo trạng thái đúng/sai hoặc đã đọc/chưa
- **Flashcard**: thẻ đã lật-xem tô nền/viền khác thẻ chưa xem (đang có dấu tick nhỏ — tăng cường thêm màu).
- **Case-study**: hiện tại `onSubmit` gọi thẳng ra ngoài, activity bị unmount ngay, không có chỗ hiện màu đúng/sai. **Đổi flow**: nhấn "Nộp bài" trước tiên chuyển sang state review NỘI BỘ (đọc-only, tô xanh/đỏ từng issue theo `classifications[id] === issue.correct`) + nút "Tiếp tục" mới thực sự gọi `onSubmit()` để bàn giao cho `ModulePlayerClient` như cũ.
- **Checkpoint result**: tô từng `<fieldset>` xanh/đỏ theo `option.correct` khớp lựa chọn đã chọn — dữ liệu `correct` đã có sẵn ở client (quiz object truyền thẳng từ server component, không strip), không cần đổi API.

### 52.4 Xem lại thông tin đã cung cấp trước đó ("context") + Planet Map badge điểm
Quyết định người dùng: áp dụng cho Checkpoint, Case-study, và Module Player nói chung (quiz-match/flashcard không thực sự thiếu context — không cần sửa riêng).

- **Module Player**: thêm `src/components/game/activity-review-drawer.tsx` — drawer liệt kê các activity ĐÃ ĐI QUA (`index < current`) trong module hiện tại, mỗi mục hiện `title` + trích đoạn prompt/scenario (không tương tác). Nút mở đặt cạnh progress bar trong `module-player-client.tsx`, ẩn khi `index === 0`.
- **Case-study**: scenario chuyển thành collapsible (nút "Ẩn/Xem lại kịch bản"), mặc định mở, có thể đóng/mở lại bất cứ lúc nào khi đang phân loại issues.
- **Checkpoint**: thêm dải chip số câu (Câu 1..N) dính ở đầu trang, bấm để cuộn tới câu đó; màu chip: chưa trả lời (trung tính) / đã trả lời (primary) trước khi nộp; đúng/sai (xanh/đỏ, tái dùng logic §52.3) sau khi nộp.
- **Planet Map badge điểm** (mở app thấy điểm ngay, theo yêu cầu tuỳ chọn của người dùng): `ActivityRun` lưu MỌI lần thử (`@@unique([...,activityId, attempt])`, không phải 1 dòng/activity) → điểm module = TRUNG BÌNH của **điểm cao nhất mỗi activity** (best-of-attempts), tính bằng 2 bước Prisma `groupBy` (không dùng `Math.random`/không liên quan hydration, đây là server-side). Thêm vào response `GET /api/progress/state` (`src/lib/api/progress-state.ts`) field `moduleScore: Record<moduleId, number>`; `computePlanetMapNodes()` (`src/lib/game/planet-map.ts`) nhận thêm map này, tính điểm trung bình các module COMPLETED của mỗi hành tinh, gắn vào `PlanetMapNode.score?`; `planet-map.tsx` hiện badge màu (§52.1) ở góc node có `score`.

### 52.5 Thứ tự triển khai (2 batch, tránh đụng file cùng lúc)
Batch A (`qe-dev`): §52.1 (score-tier + badge) + §52.3 (tô màu trạng thái) + §52.2 (random on mount) — thuần client, không đổi API/DB.
Batch B (`qe-dev`, sau khi A xong): §52.4 (review drawer + collapsible + chip checkpoint + Planet Map score, có đổi API `progress/state` + query DB) — tái dùng `ScoreBadge`/`getScoreTier` từ batch A.

## 53. Module Player: hiển thị `theory` trước activity đầu tiên (sửa bug, 2026-07-18)

Phát hiện qua test thật của người dùng (module `1.2.4`, ví dụ ATM trong `theory` được activity `1.2.4-a1` tham chiếu "ở phần lý thuyết" nhưng người dùng chưa từng thấy nội dung đó). Nguyên nhân: `ModuleSchema.theory` (`MdxRefSchema`, field bắt buộc, mọi module đều có) được truyền tới `ClientSafeContentModule` (qua `toClientSafeModule()`) nhưng **chưa từng được render ở bất kỳ đâu** — `ModulePlayerClient` chỉ render `module.activities[]`, không có UI nào hiển thị `module.theory` trước đó. Đặc biệt dễ bị bỏ sót ở module chỉ có 1 activity (như `1.2.4`) vì `ActivityReviewDrawer` (§52.4) lúc đó cũng ẩn hoàn toàn khi `index === 0`.

Sửa 2 phần:
- `ModulePlayerClient`: thêm phase `"theory"` (đứng trước `"answering"`, là phase khởi tạo) — màn hình `TheoryScreen` hiện `module.title` + `module.objective[]` + nội dung `theory`, nút "Bắt đầu" mới chuyển sang activity đầu tiên.
- `ActivityReviewDrawer` (§52.4): luôn liệt kê `theory` là mục ĐẦU TIÊN, không phụ thuộc `index` (khác với các activity trước đó — theory là context nền cho CẢ module, không phải "đã đi qua"), và không còn `return null` khi chưa có activity nào đã làm — nút "Xem lại" giờ luôn hiển thị.

Áp dụng tự động cho cả module player chính lẫn DLC player (dùng chung `ModulePlayerClient`).

## 54. Render Markdown thật cho nội dung `MdxRef` thay vì plaintext (sửa bug, 2026-07-18)

Phát hiện qua câu hỏi người dùng: nội dung tác giả soạn trong `MdxRef` (`theory`/`scenario`/`body`...) dùng cú pháp Markdown thật (heading `##`/`###`, in đậm `**...**`, list gạch đầu dòng/số thứ tự, code block, và **bảng** — xác nhận qua grep: ~408 dòng bảng `|...|` rải rác trong nội dung DLC) nhưng KHÔNG có bất kỳ thư viện render Markdown nào trong dự án — mọi nơi hiển thị chỉ dùng `whitespace-pre-wrap` trên chuỗi thô, nên `##`/`**`/`|` hiện ra thành ký tự literal thay vì định dạng.

Sửa: thêm `react-markdown` + `remark-gfm` (bảng cần GFM, không có trong CommonMark thuần) + `@tailwindcss/typography` (class `prose`/`dark:prose-invert`, Tailwind v4 dùng `@plugin` trong `globals.css`). Thêm 1 component dùng chung duy nhất `src/components/ui/markdown-content.tsx` (`<MarkdownContent text />`) — nơi DUY NHẤT import `react-markdown` trong toàn bộ codebase; KHÔNG dùng `rehype-raw` (không cần render raw HTML, giữ bề mặt tấn công đóng dù nội dung do tác giả tin cậy soạn). Thay `whitespace-pre-wrap` bằng `<MarkdownContent>` ở: `reading.tsx`, `case-study.tsx` (scenario), `TheoryScreen` (§53), `ActivityReviewDrawer` (§52.4, cả 2 loại preview), và `code-sandbox.tsx` (chỉ `subjectDescription` — KHÔNG áp dụng cho `implResult.output`, đó là output chương trình thô, không phải Markdown).

## 55. Giảm độ trễ điều hướng — loading.tsx, cache content loader, bỏ waterfall progress-state (sửa hiệu năng, 2026-07-18)

Phát hiện qua phản hồi người dùng ("click vào item/link không thấy phản hồi liền, 1 lúc mới load"). Điều tra thực tế (agent Explore) xác định 3 nguyên nhân cộng dồn, không phải 1 bug đơn:

1. **Không có `loading.tsx` nào trong toàn app** (`map/`, `planet/[slug]/`, `module/[id]/`, `checkpoint/[checkpointId]/` đều thiếu) — 4 page này là Server Component `async`; khi click `next/link`, Next.js chờ RSC payload trang đích render xong ở server rồi mới cập nhật UI, không có gì hiện ra ngay nên cảm giác "click không phản hồi".
2. `getContentGraph()`/`getBadgeDefinitions()`/`getCheckpointQuiz()` (`src/lib/content/index.ts` → `loader.ts`) đọc file đồng bộ (`readFileSync`/`readdirSync`) KHÔNG cache — chạy lại trên MỌI request, vì mọi `page.tsx` gọi `getRequestLocale()` → `cookies()` nên tắt Next.js Full Route Cache (route luôn dynamic).
3. `map`/`planet` page: Server Component chỉ truyền `planets`; `MapPageClient`/`PlanetPageClient` (`"use client"`) mới gọi `useProgressState()` fetch `GET /api/progress/state` SAU KHI hydrate — waterfall 2 tầng (chờ RSC render xong → chờ thêm 1 network round-trip) ở lần vào đầu session.

Sửa (không đổi hành vi nghiệp vụ, chỉ đổi thời điểm/cách tải):

### 55.1 `loading.tsx` cho 4 route
Thêm `src/app/(game)/{map,planet/[slug],module/[id],checkpoint/[checkpointId]}/loading.tsx` — skeleton tối giản (khung xám `animate-pulse`, tái dùng `bg-muted`/`rounded-xl` sẵn có trong theme), không gọi API/DB. Next.js tự hiện skeleton này ngay khi click Link, trong lúc chờ RSC render trang đích.

### 55.2 Cache content loader trong memory (module scope)
`src/lib/content/index.ts`: cache kết quả `loadContentGraphFromDir`/`loadBadgeDefinitionsFromFile`/`loadCheckpointQuizFromFile` bằng `Map` ở module scope, key theo tham số (locale, và thêm checkpointId cho quiz) — nội dung chỉ đổi khi redeploy (không có cơ chế sửa nội dung lúc runtime), nên cache vô thời hạn an toàn. Nhánh test (`CONTENT_SOURCE=fixture`) không đụng cache — vẫn trả trực tiếp fixture như cũ, không thay đổi hành vi test hiện có.

### 55.3 Bỏ waterfall progress-state ở lần tải đầu mỗi trang
Extract phần tính state hiện có trong `GET /api/progress/state` (`src/app/api/progress/state/route.ts`) thành hàm dùng lại `getProgressStateForUser(userId)` (file mới `src/lib/api/progress-state-server.ts`, server-only — không đổi response shape/API route, route vẫn gọi hàm này). `map/page.tsx` và `planet/[slug]/page.tsx` gọi hàm này (song song với `getContentGraph`, cùng 1 `Promise.all`) rồi truyền kết quả xuống làm `initialData` cho `useProgressState()` (TanStack Query v5, option `initialData`) — `MapPageClient`/`PlanetPageClient` nhận thêm prop `initialProgressState`. Bỏ được lượt "Đang tải…" ở lần vào đầu; cơ chế invalidate/refetch sau khi làm activity (`checkpoint-client.tsx`, `module-player-client.tsx` đang `invalidateQueries(["progress-state"])`) giữ nguyên không đổi.

## 56. DLC 6 "Blockchain, Crypto & Fintech" — nội dung 4 chủ đề (thiết kế, 2026-07-23)

Yêu cầu người dùng (2026-07-23): bổ sung DLC về blockchain/crypto/fintech, lồng ghép kinh nghiệm thực tế (sự cố có thật) để học viên tự tin ứng dụng ra ngoài đời. Đã research thực tế (nguồn: Ethereum.org, Chainlink, Trail of Bits/Slither, Parity postmortem, Chainalysis, Richmond Fed, PRMIA case study Knight Capital, Stripe idempotency docs...) trước khi thiết kế nội dung — xem chi tiết nguồn ở từng module bên dưới.

### 56.1 Số hiệu DLC — DLC 6, KHÔNG phải DLC 4/5
Đã xác nhận với người dùng: **DLC 4** (Network & Telecom) đang được soạn ở 1 session khác song song, **DLC 5** để trống tránh đụng chạm — pack này dùng **`dlc-6`** (order 6). Namespacing module tiền tố `dlc6-<chủ-đề>-1`, đúng quy tắc bắt buộc §46.2 (không trùng format `X.Y.Z` của 6 Hành Tinh chính, không trùng tiền tố `dlc1-`/`dlc2-`/`dlc3-` đã dùng). Cấu trúc file mirror DLC1-3 (§47.1/§48.1/§49.1): `src/content/dlc/dlc-6/planet.json` (id `dlc-6`, order 6) + 4 Level (`level-1`..`level-4`, mỗi Level 1 module).

### 56.2 Vì sao tách DLC riêng thay vì thêm ngành thứ 6 vào DLC1
DLC1 "Ngành đặc thù" (Banking/Healthcare/E-commerce/Games/Automotive) coi mỗi chủ đề là MỘT NGÀNH ứng dụng domain knowledge cụ thể. Blockchain/crypto/fintech không chỉ là một ngành mà là một **bộ kỹ thuật kiểm thử khác hẳn** (immutability không rollback được, determinism giữa các node, gas, smart contract testing tools, sự cố thật làm bài học điều tra root-cause) — đủ chiều sâu cho 4 module riêng, không gọn vào 1-2 module như các ngành khác trong DLC1.

### 56.3 Phân biệt với nội dung đã có
- Khác `dlc1-banking-1` (rounding/reconciliation/audit trail cho banking truyền thống, KHÔNG phải blockchain) — DLC6 dạy kỹ thuật kiểm thử ĐẶC THÙ của hệ thống blockchain/crypto, và fintech ở góc độ hoàn toàn khác (idempotency/chargeback/KYC-AML, không lặp rounding/audit trail).
- Khác `3.1.2` (OWASP/lỗ hổng kỹ thuật ứng dụng web) — rủi ro blockchain ở đây không phải "bị khai thác lỗ hổng web thường" mà là các lớp lỗi riêng của smart contract/consensus/vận hành ví-sàn.
- Khác `dlc2-privacy-engineering-1`/`dlc2-test-analytics-1` — không trùng chủ đề.

### 56.4 4 module — nội dung, nguồn thực tế, ánh xạ activity type

**`dlc6-smart-contract-1` — Đặc thù kiểm thử Blockchain/Smart Contract**
Góc độ: vì sao QA blockchain khác web/backend thường — immutability (không rollback được, mọi deploy mainnet là "một chiều", chỉ có checklist/staged canary/kill-switch làm lưới an toàn), determinism bắt buộc giữa mọi node (không dùng random/thời gian thực/số thực trong logic on-chain), gas là một chiều đo cần test riêng (gas regression/gas griefing), testnet vs mainnet-fork (kỹ thuật chuẩn ngành: fork mainnet tại đúng block trước 1 exploit đã biết để tái hiện + verify bản vá, không chỉ tin tưởng suông), bộ công cụ Slither (static analysis)/Echidna (property-based fuzzing với invariant)/Mythril (symbolic execution bytecode)/Certora (formal verification) — kết hợp đa công cụ nâng tỷ lệ phát hiện lỗi từ ~40-60% (1 công cụ) lên ~75-90%. Nhấn mạnh: audit chuyên nghiệp (CertiK/Trail of Bits/OpenZeppelin) là Ý KIẾN THỨ HAI áp dụng 1 lần, muộn, đắt đỏ — không thay thế được test suite của chính team.
Case study lồng ví dụ thật: The DAO hack 2016 (reentrancy — gọi lại hàm `withdraw` trước khi số dư nội bộ được trừ, nguồn gốc của toàn bộ pattern checks-effects-interactions và detector reentrancy trong Slither ngày nay).
Activity: `reading` + `case-study` (đánh giá 1 kế hoạch test smart contract giả định qua các khía cạnh trên — mỗi bước là THỰC HÀNH ĐÚNG hay THIẾU SÓT RỦI RO THẬT).

**`dlc6-incident-lessons-1` — Bài học từ các vụ hack tỷ đô có thật**
Góc độ: rèn tư duy điều tra root-cause — với MỖI sự cố thật, xác định ĐÚNG loại lỗi kiểm thử/quy trình lẽ ra đã bắt được nó, KHÔNG học thuộc chi tiết kỹ thuật sâu. 4 sự cố dùng (đã kiểm chứng nguồn, xem §56 mở đầu):
  - **Parity multisig freeze 2017** — hợp đồng thư viện dùng chung bị bỏ ngỏ (chưa từng "khoá" quyền sở hữu sau deploy), một người dùng vô tình trở thành owner rồi gọi `selfdestruct`, đóng băng vĩnh viễn ~513.774 ETH của 587 ví. Bài học: test access-control cho "hàm chỉ được gọi 1 lần lúc deploy" (init-idempotency) + static rule cờ `selfdestruct` reachable từ code không có quyền.
  - **Poly Network 2021** — lỗi phân quyền cho phép attacker tự đặt lại địa chỉ "keeper" (địa chỉ được phép thực thi lệnh cross-chain) thành chính mình — không phải lộ khoá riêng tư. Bài học: test RBAC cho câu hỏi "ai được phép gọi hàm đổi người được phép gọi hàm khác".
  - **Ronin Bridge/Axie Infinity 2022** — không phải lỗi smart contract mà là lỗi VẬN HÀNH: 1 quyền ký tạm thời cấp lúc xử lý tải cao (11/2021) không bao giờ bị thu hồi, attacker khai thác lại quyền đó sau khi lừa đảo lấy được 4/9 khoá validator còn lại. Bài học: mọi cấp quyền tạm thời phải có hạn dùng + rà soát định kỳ tự động ("access review" như một test/audit, không phải code bug).
  - **Mt. Gox 2011-2014** — không phải 1 vụ hack mà là rò rỉ dần qua nhiều năm do ví nóng thiếu multisig/cold storage, và QUAN TRỌNG NHẤT: thiếu đối soát liên tục số dư on-chain thật với sổ cái nội bộ — nếu có, việc rò rỉ đã bị phát hiện trong vài ngày thay vì vài năm.
Activity: `reading` (kể 4 sự cố + bài học kiểm thử tương ứng) + `quiz-match` (ghép sự cố ↔ đúng loại lỗi gốc/bài học kiểm thử — activity type mới cho DLC, phù hợp bản chất "ghép cặp" của bài học).

**`dlc6-fintech-payments-1` — Kiểm thử Thanh toán & Tuân thủ Fintech**
Góc độ (khác hẳn `dlc1-banking-1` — không lặp rounding/audit trail): **idempotency key** chống double-charge khi client retry (verify 2 request cùng key → đúng 1 lần charge + cùng 1 response; request cùng key nhưng khác payload → phải bị từ chối, không âm thầm dùng cache sai payload); **reconciliation** giữa nhiều hệ thống — kiểm thử chính job đối soát bằng cách chèn 1 sai lệch giả có chủ đích và xác nhận job THẬT SỰ bắt được nó (tư duy "test cái test", không chỉ tin "job chạy xong là ổn"); **chargeback/dispute flow** (khác refund thường — do ngân hàng thẻ khởi xướng, đảo ngược giao dịch ĐÃ settle, có state machine + deadline riêng); **KYC/AML** — traceability matrix map từng yêu cầu quy định ↔ test case ↔ bằng chứng đã chạy (kiểm toán cần BẰNG CHỨNG đã test, không chỉ "test đã pass"); **PCI-DSS scope creep** — 1 tính năng mới âm thầm chạm dữ liệu thẻ mà không ai re-scope lại. Case study thật: Knight Capital 2012 (mất $460M/45 phút vì 1 trong 8 server chạy code cũ chưa được xoá, không có bước verify checksum đồng nhất giữa các server sau deploy, rồi cố "rollback" khẩn cấp lại đẩy code lỗi ra CẢ 8 server).
Activity: `reading` + `testcase-writer` (viết test case cho API thanh toán chống double-charge khi client retry với cùng idempotency key).

**`dlc6-exchange-wallet-1` — QA cho Sàn Giao dịch & Ví Crypto**
Góc độ: matching engine cần deterministic replay testing (cùng chuỗi lệnh đầu vào → luôn ra cùng chuỗi khớp lệnh + cùng trạng thái sổ lệnh, test bằng record-and-replay traffic thật, không chỉ unit test cô lập); ví nóng/lạnh — test chính sách ngưỡng giá trị ví nóng + auto-sweep tự động khi vượt ngưỡng (không tin vào quy trình thủ công), multisig M-of-N (test rằng M-1 chữ ký KHÔNG thể thực thi, và không tồn tại đường "quyền thay thế" nào bị quên — liên hệ trực tiếp bài học Ronin), test khôi phục ví từ backup định kỳ (backup chưa từng thử khôi phục không phải là backup); ngưỡng xác nhận (confirmation) theo rủi ro reorg từng chain — cần test case tiêm reorg giả lập (1 khoản deposit đã ghi nhận bị đảo ngược 1 block sau — hệ thống phải phát hiện + đảo ngược credit, không để lại số dư ảo); race condition khi nhiều request đồng thời tác động cùng 1 số dư (check-rồi-act không atomic → 2 lệnh rút cùng lúc đều pass check trước khi trừ tiền); load test theo ĐỢT BIẾN ĐỘNG GIÁ (10-50x đột biến trong vài phút khi thị trường biến động mạnh) thay vì ramp đều — ưu tiên test graceful degradation (vẫn xem/rút được tiền dù đặt lệnh mới bị rate-limit, không sập toàn bộ nền tảng).
Activity: `reading` + `case-study` (đánh giá kế hoạch QA sàn giao dịch giả định qua 4 khía cạnh trên — mỗi khía cạnh là THỰC HÀNH ĐÚNG hay THIẾU SÓT RỦI RO THẬT).

### 56.5 Không đổi
Không checkpoint/badge/gate (đúng reward model §46.3, mọi module luôn `AVAILABLE`/`COMPLETED`). Không sửa code hạ tầng DLC (loader/API/UI đã tổng quát đủ dùng cho `dlc-6` như DLC1-3) — chỉ thêm nội dung `src/content/dlc/dlc-6/`. `quiz-match` là activity type ĐÃ CÓ trong schema/engine (dùng ở 6 Hành Tinh chính, xem `1.1.3`) — DLC6 chỉ là lần đầu áp dụng type này trong phạm vi DLC, không cần đổi schema/component nào.

## 57. DLC 4 "Hạ tầng Mạng & Viễn thông" — nội dung 4 chủ đề (thiết kế, 2026-07-23)

Yêu cầu người dùng (2026-07-23): bổ sung DLC về network management/DHCP/DNS/IPAM và các hệ thống dạng OSS/NMS của nhà mạng viễn thông, dựa trên kinh nghiệm thật của người dùng từng QA cho **Alcatel-Lucent VitalQIP** (DDI: DNS/DHCP/IPAM) và **5620 SAM/AMS** (Service Aware Manager — quản lý mạng IP/MPLS), cùng thiết bị **Nortel** — để học viên vững vàng hơn nếu sau này QA cho nhà mạng lớn. Đã research thực tế trước khi thiết kế (nguồn: tài liệu Nokia/Alcatel-Lucent VitalQIP &amp; 5620 SAM, RFC 2131/3046/3074/5936/1996/4033-4035, ISC/Microsoft DHCP failover docs, CVE-2008-1447 Kaminsky, TM Forum Frameworx/eTOM, tài liệu GNS3/SNMP simulator — chi tiết theo từng module bên dưới).

### 57.1 Số hiệu DLC — DLC 4, order 4
Dùng **`dlc-4`** (order 4), đặt trước DLC 6 trên trang `/dlc` (DLC 5 để trống — xác nhận song song với session soạn DLC 6, xem §56.1/PLAN.md). Namespacing module tiền tố `dlc4-<chủ-đề>-1`, đúng quy tắc bắt buộc §46.2. Cấu trúc file mirror DLC1-3/DLC6: `src/content/dlc/dlc-4/planet.json` (id `dlc-4`, order 4) + 4 Level (`level-1`..`level-4`, mỗi Level 1 module, đúng độ sâu "1-2 module/chủ đề" đã chọn cho mọi DLC).

### 57.2 Phân biệt với nội dung đã có
Đã grep toàn bộ `src/content/planets/` (6 Hành Tinh chính) + DLC 1/2/3 hiện có: **không có bất kỳ nội dung nào** về DHCP/DNS/IPAM/SNMP/network management — DLC 4 là mảng kiến thức hoàn toàn mới, không trùng lặp với module nào. 4 chủ đề chọn để phủ đúng 2 lớp hệ thống kinh điển của một NOC viễn thông (DDI/IPAM kiểu VitalQIP, NMS/EMS kiểu 5620 SAM) + 2 góc quy trình/thực chiến (đa vendor &amp; môi trường lab, change management) — không chỉ dạy giao thức suông mà dạy vì sao QA viễn thông vận hành khác hẳn QA web/app thông thường (kiểm thử "five nines"/failover, maintenance window nghiêm ngặt, quy mô hàng nghìn thiết bị).

- **DDI (chủ đề 1) khác NMS (chủ đề 2)**: DDI quản lý DỮ LIỆU ĐỊNH DANH (địa chỉ IP/tên miền) qua giao thức cấp phát (DHCP)/phân giải (DNS); NMS quản lý TRẠNG THÁI VẬN HÀNH của thiết bị mạng (fault/performance/provisioning qua SNMP) — hai lớp hệ thống tách biệt trong kiến trúc VitalQIP (DDI) vs 5620 SAM (NMS) người dùng từng làm việc, không chồng lấn.
- **Interop &amp; lab (chủ đề 3) khác 2 chủ đề trên**: không dạy sâu thêm giao thức mà dạy TƯ DUY THIẾT KẾ MÔI TRƯỜNG TEST khi không có mạng carrier thật (GNS3/SNMP simulator) + rủi ro riêng khi thiết bị đa vendor (Nortel/Alcatel/Cisco) phải tương tác với nhau.
- **Change management (chủ đề 4) khác 3 chủ đề trên**: không dạy kỹ thuật/hệ thống mà dạy QUY TRÌNH TỔ CHỨC (ITIL change management, TM Forum eTOM) quyết định KHI NÀO và AI được phép đưa 1 thay đổi lên production — lồng 2 case dựa trên lớp lỗi thật đã research để minh hoạ hậu quả khi quy trình/test bỏ sót một bước.
- Khác `4.1.1` (observability hạ tầng ứng dụng nói chung: log/metrics/traces) — DLC4 là quản lý/kiểm thử THIẾT BỊ MẠNG VẬT LÝ và giao thức mạng lõi, không phải observability tầng ứng dụng.
- Khác `3.1.2` (OWASP/lỗ hổng web) — rủi ro ở đây là lớp lỗi riêng của giao thức mạng/hệ thống quản lý mạng (DHCP starvation, DNS cache poisoning, alarm storm), không phải lỗ hổng ứng dụng web.

### 57.3 Cách lồng "trải nghiệm thật" — quyết định đã xác nhận với người dùng
Người dùng xác nhận không nhớ chi tiết cụ thể để kể lại (đã lâu), nên case study viết theo giọng **kể chuyện nghề nghiệp ngôi thứ nhất** ("một kỹ sư QA từng làm việc với hệ thống VitalQIP/5620 SAM/thiết bị Nortel kể lại...") dựa trên các LỚP LỖI THẬT đã research có nguồn/CVE cụ thể (không bịa chi tiết đời tư/khách hàng), KHÔNG khẳng định đây là chuyện cá nhân đã xảy ra đúng như vậy — tương tự cách DLC6 (§56.4) dùng The DAO/Parity/Ronin/Mt. Gox/Knight Capital làm case study thật mà không cần là chuyện tự thân tác giả.

### 57.4 4 module — nội dung, nguồn thực tế, ánh xạ activity type

**`dlc4-ddi-1` — DDI: Quản lý DNS/DHCP/IP tập trung**
Góc độ: kiến trúc DDI kiểu VitalQIP — Enterprise Server trung tâm (nguồn sự thật IPAM) sinh config → **verify trước khi push** ra các DNS/DHCP server vùng/từ xa (nếu bỏ bước verify này, 1 lỗi cú pháp nhỏ ở trung tâm có thể phá hỏng DNS/DHCP của cả một vùng cùng lúc); DORA (Discover-Offer-Request-Ack); lease renewal T1 (50% lease, unicast renew) / T2 (87.5%, broadcast rebind khi server gốc mất liên lạc); **DHCP failover** — split-scope vs load-balance (RFC 3074, hash 50/50), **MCLT (Maximum Client Lead Time)** là tham số quyết định server B được phép tự gia hạn lease của server A tối đa bao lâu khi mất liên lạc — nếu MCLT đặt sai hoặc test thiếu kịch bản "mất liên lạc đúng giữa MCLT", có thể sinh double-allocation hoặc client bị từ chối gia hạn nhầm; relay agent + **Option 82** (RFC 3046 — sub-option Circuit ID/Remote ID định danh vị trí thuê bao, quan trọng với ISP/BNG); DNS **serial number/NOTIFY/AXFR-IXFR** (RFC 1996/5936/1995) quyết định khi nào secondary DNS đồng bộ zone — quên tăng serial sau khi sửa zone là lỗi kinh điển khiến thay đổi "không bao giờ lan ra" dù trung tâm đã đúng.
Case study (giọng kể chuyện nghề nghiệp, xem §57.3): 1 thay đổi DNS zone tại Enterprise Server không lan ra được 1 remote server cụ thể sau maintenance window — điều tra dẫn tới serial number không tăng đúng cách + NOTIFY bị chặn bởi ACL vùng đó, không phải lỗi zone data.
Activity: `reading` + `testcase-writer` (viết test case cho kịch bản DHCP failover: 2 server mất liên lạc đúng giữa cửa sổ MCLT, xác nhận không double-allocation và không client nào bị từ chối gia hạn oan).
XP: `reading` 20 + `testcase-writer` 60 = 80 (đúng khung DLC1-3/6).

**`dlc4-nms-1` — NMS/EMS: Giám sát &amp; điều phối mạng viễn thông**
Góc độ: kiến trúc NMS kiểu 5620 SAM — NE discovery/topology tự động; fault management: NE gửi **SNMP trap**, SAM chuyển thành alarm rồi forward qua **JMS** cho OSS client theo topic đã subscribe; **northbound interface (NBI)** — XML/JMS là một HỢP ĐỒNG mà OSS client phụ thuộc, đổi schema NBI mà không kiểm thử contract sẽ làm gãy toàn bộ OSS phía sau; provisioning workflow (kích hoạt dịch vụ IP/MPLS/Ethernet) cần test cả đường rollback khi provisioning thất bại giữa chừng; server redundancy — cluster chính có redundant pair (**phần cứng 2 bên phải khớp nhau**, auxiliary collector không được đặt chung server với main), test failover phải xác nhận không mất alarm/event đang xử lý giữa lúc chuyển đổi; **alarm storm** — một sự cố vật lý (đứt cáp, mất nguồn) sinh ra hàng loạt trap gần như đồng thời từ nhiều NE liên quan, hệ thống fault management tốt phải CORRELATE về đúng 1 root-cause alarm thay vì hiện hàng trăm alarm rời rạc làm ngập màn hình NOC.
Case study (giọng kể chuyện nghề nghiệp): một sự cố mất nguồn tại 1 node mạng sinh ra alarm storm hàng trăm cảnh báo từ các NE phụ thuộc — bài tập yêu cầu học viên phân biệt đâu là root-cause alarm thật cần xử lý ngay, đâu là alarm thứ cấp hợp lý (không phải bug hệ thống), qua đó hiểu vì sao thiết kế correlation logic là một hạng mục QA quan trọng chứ không phải "hiển thị càng nhiều cảnh báo càng an toàn".
Activity: `reading` + `case-study` (đánh giá 8 hạng mục trong 1 tình huống alarm storm/fault-management giả định — mỗi hạng mục là THIẾU SÓT THẬT hay ĐÃ ĐỦ, đúng format case-study đã dùng ở DLC1).
XP: `reading` 20 + `case-study` 60 = 80.

**`dlc4-interop-1` — Đa nhà cung cấp &amp; Môi trường lab viễn thông**
Góc độ: vì sao QA viễn thông khác web/app QA — yêu cầu **"five nines" (99.999%)** khiến failover/HA phải được TEST THẬT chứ không chỉ tin cấu hình đúng trên giấy (Relianoid — "failover chưa từng test không phải là failover"); **maintenance window** nghiêm ngặt (thay đổi chỉ được thực hiện trong khung giờ đã duyệt, không "chữa cháy" tuỳ hứng — nối vào chủ đề 4); test tương tác thiết bị **đa vendor** (Nortel/Alcatel-Lucent/Cisco cùng một mạng) — mỗi hãng có thể lệch chuẩn MIB/firmware dù cùng tuân RFC, sinh lỗi interop không xuất hiện khi test đơn-vendor; công cụ lab thực tế thay cho mạng carrier thật: **GNS3** (giả lập topology đa vendor) và **SNMP simulator** (giả lập trap/MIB behavior) — cho phép test kịch bản fault mà không cần hàng nghìn thiết bị vật lý; test nâng cấp/patch ở quy mô hàng nghìn thiết bị (rolling upgrade, không được để cả mạng cùng gặp lỗi như bug đang test).
Case study (giọng kể chuyện nghề nghiệp): đánh giá 1 kế hoạch rollout nâng cấp firmware cho một mạng có cả thiết bị Nortel lẫn Alcatel-Lucent — phân biệt bước RỦI RO THẬT bị thiếu (vd không test rollback, không có lô pilot nhỏ trước khi rollout toàn mạng, bỏ qua chênh lệch MIB giữa 2 hãng) với bước ĐÃ ĐỦ.
Activity: `reading` + `case-study` (đánh giá kế hoạch rollout đa vendor giả định qua các khía cạnh trên).
XP: `reading` 20 + `case-study` 60 = 80.

**`dlc4-changemgmt-1` — Change Management &amp; Sự cố thực tế trong mạng viễn thông**
Góc độ: quy trình ITIL change management (recorded → evaluated → authorized → prioritized → planned → **tested** → implemented → documented → reviewed) mà TM Forum eTOM dùng làm khung cho vận hành mạng viễn thông — QA không đứng ngoài quy trình này mà là MỘT BƯỚC BẮT BUỘC trong đó, không phải "ship khi nào xanh"; 2 lớp lỗi thật minh hoạ hậu quả khi bước test/quy trình bị bỏ sót: **DNS cache poisoning kiểu Kaminsky (CVE-2008-1447, 2008)** — Query ID 16-bit + response dự đoán được cho phép kẻ tấn công giả mạo hàng loạt response cho sub-domain ngẫu nhiên chưa tồn tại, mỗi lần là 1 cơ hội đầu độc cache; vá bằng random hoá source port nhưng KHÔNG triệt để vì một số thiết bị NAT chuẩn hoá lại port — bài học: QA cần test cả entropy nguồn ngẫu nhiên LẪN hành vi của thiết bị trung gian (NAT/firewall) trên đường đi, không chỉ test server DNS đơn lẻ; **DHCP starvation/rogue server** (công cụ như Gobbler dùng MAC giả tràn hết scope DHCP rồi chèn rogue server) — mitigation chuẩn là DHCP snooping (port trusted/untrusted) + rate-limit request/port + giới hạn lease/MAC — bài học: QA cần có test case cho kịch bản "một client bất thường xin quá nhiều lease trong thời gian ngắn", không chỉ test luồng DORA hợp lệ.
Case study (giọng kể chuyện nghề nghiệp): review 1 change request thêm rule tường lửa mới trước khi lên production theo đúng quy trình change management — xác định bước nào trong quy trình đáng lẽ bắt được rủi ro kiểu Kaminsky/DHCP-starvation nếu team bỏ qua (thiếu test entropy/NAT, thiếu rate-limit test) và bước nào đã đủ.
Activity: `reading` + `case-study` (đánh giá 1 change request giả định qua lăng kính quy trình + 2 lớp lỗi thật ở trên).
XP: `reading` 20 + `case-study` 60 = 80.

Tổng DLC 4: 4 module × 80 XP = 320 XP.

### 57.5 Không đổi
Không checkpoint/badge/gate (đúng reward model §46.3, mọi module luôn `AVAILABLE`/`COMPLETED`). Không sửa code hạ tầng DLC (loader/API/UI đã tổng quát đủ dùng cho `dlc-4` như DLC1-3/6) — chỉ thêm nội dung `src/content/dlc/dlc-4/`. Chỉ dùng activity type đã có (`reading`/`case-study`/`testcase-writer`), không cần đổi schema/component nào.

## 58. DLC 7 "AI Creative QA" — nội dung 4 chủ đề (thiết kế, 2026-07-24)

Yêu cầu người dùng (2026-07-24): bổ sung DLC về QA cho mảng **AI graphic design** và **AI content** — kiểm thử OUTPUT của hệ thống AI sinh ảnh/nội dung (không phải "dùng AI để làm QA", đã có ở Hành Tinh 5/checkpoint `2.1.1`). Brainstorm ban đầu đưa 4 nhóm ý tưởng, người dùng xác nhận giữ cả 4 và gộp thành 1 DLC duy nhất (không tách DLC riêng cho graphic vs content).

### 58.1 Số hiệu DLC — DLC 7, order 7
DLC 4 (Network & Telecom) và DLC 6 (Blockchain/Crypto/Fintech) đang được soạn ở 2 session khác song song, DLC 5 để trống làm khoảng đệm (xem §56.1/§57.1) — pack này dùng **`dlc-7`** (order 7), số tiếp theo chưa dùng. Namespacing module tiền tố `dlc7-<chủ-đề>-1`, đúng quy tắc bắt buộc §46.2. Cấu trúc file mirror DLC1-4/6: `src/content/dlc/dlc-7/planet.json` (id `dlc-7`, order 7) + 4 Level (`level-1`..`level-4`, mỗi Level 1 module, đúng độ sâu "1-2 module/chủ đề" đã chọn cho mọi DLC).

### 58.2 Phân biệt với nội dung đã có
Đã grep toàn bộ `src/content/` cho các từ khoá liên quan (`bias`, `hallucination`, `golden set`, `brand voice`, `watermark`, `deepfake`, `content moderation`) — các module trùng từ khoá đều thuộc chủ đề khác hẳn:
- `5.1.1`/`5.1.2`/`5.1.4`/`3.2.4` (chiến lược/quản trị rủi ro/playbook khi DÙNG AI làm công cụ QE) — khác hoàn toàn: DLC7 kiểm thử CHẤT LƯỢNG OUTPUT của hệ thống AI sinh ảnh/nội dung như một SẢN PHẨM cần QA, không phải rủi ro khi áp dụng AI vào quy trình QE nội bộ.
- `5.3.1` ("Test Coverage AI-generated") — chỉ số coverage cho phần TEST CODE do AI sinh, không liên quan ảnh/nội dung sáng tạo.
- `2.1.2` (sinh test case từ requirement bằng AI) — dùng AI như công cụ hỗ trợ viết test, khác hẳn phạm vi DLC7.
- Khác `dlc2-ai-observability-1` — DLC2 theo dõi model drift/chất lượng dự đoán CỦA MỘT MODEL theo thời gian (giám sát vận hành); DLC7 là GATE chất lượng từng asset/nội dung cụ thể trước khi publish (kiểm thử acceptance, không phải giám sát dài hạn).
- Checkpoint `2.1.1` (cấu trúc prompt) dạy viết prompt tốt; DLC7 dạy kiểm thử OUTPUT sau khi đã có prompt, một bước khác trong pipeline.

### 58.3 4 module — nội dung, nguồn thực tế, ánh xạ activity type

**`dlc7-prompt-to-output-1` — Kiểm thử Output AI Graphic Design khớp Brief**
Góc độ: output của mô hình sinh ảnh không xác định (non-deterministic) — QA phải định nghĩa "Definition of Done" cho MỘT BATCH ảnh AI sinh trước khi duyệt: bố cục/tỷ lệ khung hình đúng brief, đúng số lượng đối tượng, không lỗi giải phẫu điển hình (ngón tay thừa/thiếu, chữ trong ảnh bị méo — lỗi kinh điển của mô hình diffusion), độ phân giải/định dạng đúng kênh xuất bản; kiểm bằng checklist thủ công KẾT HỢP rule tự động (vd OCR kiểm tra chữ trong ảnh có đọc được không) thay vì chỉ "nhìn qua thấy đẹp là duyệt".
Case study thật: "Willy's Chocolate Experience" tại Glasgow (2/2024) — vé bán dựa trên ảnh quảng cáo AI-generated hoành tráng, nhưng sự kiện thực tế chỉ là một nhà kho trống với vài món trang trí sơ sài, gây phẫn nộ và phải hoàn tiền hàng loạt — bài học: không có bước acceptance test nào đối chiếu asset quảng cáo với khả năng thực thi thật trước khi publish.
Activity: `reading` + `testcase-writer` (viết test case duyệt 1 batch ảnh AI sinh cho chiến dịch marketing giả định, dựa trên Definition of Done ở trên).
XP: `reading` 20 + `testcase-writer` 60 = 80.

**`dlc7-bias-brand-provenance-1` — Bias, Đồng nhất Thương hiệu & Truy xuất Nguồn gốc cho Ảnh AI**
Góc độ: bias trong ảnh AI sinh là RỦI RO HAI CHIỀU — vừa thiếu đa dạng đại diện, vừa có thể SAI khi công cụ giảm-thiên-lệch áp đặt đa dạng vào bối cảnh lịch sử/thực tế không phù hợp (cần test cả 2 hướng, không chỉ 1 checklist "có đủ đa dạng chưa"); đồng nhất thương hiệu ở QUY MÔ BATCH (palette/style/nhân vật phải nhất quán qua hàng chục asset, không chỉ đẹp từng ảnh riêng lẻ); truy xuất nguồn gốc qua chuẩn **C2PA (Content Credentials)** — liên minh Adobe/Microsoft/OpenAI/Google gắn manifest xác thực nguồn gốc vào metadata ảnh, nhưng credentials này DỄ MẤT qua các bước xử lý ảnh thông thường (resize/crop/re-export/chụp màn hình) nên cần test riêng việc bảo toàn credentials xuyên suốt pipeline xuất bản.
Case study thật: Google Gemini image generator (2/2024) bị tạm ngưng tính năng sinh ảnh người sau khi tạo ra hình ảnh lịch sử sai lệch bối cảnh (vd nhân vật lịch sử bị đổi sắc tộc không phù hợp) do cơ chế giảm thiên lệch áp dụng cứng nhắc mọi ngữ cảnh.
Activity: `reading` + `case-study` (đánh giá 1 kế hoạch QA cho bộ ảnh AI sinh chiến dịch quảng cáo qua 3 khía cạnh: bias hai chiều/đồng nhất thương hiệu/bảo toàn content credentials — mỗi khía cạnh là THỰC HÀNH ĐÚNG hay THIẾU SÓT RỦI RO THẬT).
XP: `reading` 20 + `case-study` 60 = 80.

**`dlc7-hallucination-goldenset-1` — Hallucination & Golden-Set Evaluation cho Nội dung AI**
Góc độ: mọi nội dung AI sinh liên quan CHÍNH SÁCH/CAM KẾT với khách hàng phải qua gate kiểm chứng fact trước khi publish — không thể biện hộ "AI tự chịu trách nhiệm"; xây **golden set** (tập câu hỏi/tình huống đã biết đáp án đúng, review định kỳ) để đo % LỆCH của hệ thống content generation so với chuẩn, thay vì đánh giá cảm tính "đọc thấy ổn"; **LLM-as-judge** kết hợp rubric làm lớp chấm điểm tự động ở quy mô lớn trước khi đưa cho người review lần cuối.
Case study thật: Air Canada (2/2024) — chatbot AI hứa sai chính sách hoàn tiền bereavement fare, tòa án dân sự British Columbia (Civil Resolution Tribunal) phán quyết hãng vẫn phải chịu trách nhiệm dù lập luận "chatbot là một thực thể tách biệt". Case 2: Deloitte Australia (2025) — báo cáo tư vấn cho chính phủ liên bang bị phát hiện chứa trích dẫn học thuật giả do AI sinh (fabricated citations), phải sửa lại báo cáo và hoàn một phần phí.
Activity: `reading` + `bug-report` (viết báo cáo lỗi cho 1 đoạn nội dung AI sinh chứa thông tin sai/trích dẫn giả, chỉ rõ evidence & mức độ nghiêm trọng theo đúng format `bug-report` đã dùng ở `1.3.4`/`2.3.2`/`3.3.2`).
XP: `reading` 20 + `bug-report` 60 = 80.

**`dlc7-brandvoice-localization-1` — Brand Voice & Localization QA cho Nội dung AI**
Góc độ: giọng văn thương hiệu (formal/informal, mức hài hước, cụm từ cấm) cần rubric rõ ràng để chấm nội dung AI sinh, không phải cảm nhận chủ quan; **back-translation** (dịch xuôi rồi dịch ngược) là kỹ thuật phát hiện mất nghĩa/idiom khi QA nội dung đã dịch bởi AI; khung ngành **MQM (Multidimensional Quality Metrics — TAUS/QTLaunchPad)** đo lỗi dịch theo 2 chiều: LOẠI lỗi (accuracy/fluency/terminology/locale-convention) × MỨC ĐỘ (minor/major/critical) — dùng để ra quyết định accept/reject/human-review ở QUY MÔ LỚN thay vì đọc từng câu.
Activity: `reading` + `decision-table` (xây bảng quyết định accept/reject/human-review cho nội dung đã dịch bởi AI, dựa trên loại lỗi × mức độ nghiêm trọng theo khung MQM — lần đầu áp dụng `decision-table` trong phạm vi DLC, type đã có sẵn trong schema/engine dùng ở Hành Tinh chính).
XP: `reading` 20 + `decision-table` 60 = 80.

Tổng DLC 7: 4 module × 80 XP = 320 XP.

### 58.4 Không đổi
Không checkpoint/badge/gate (đúng reward model §46.3, mọi module luôn `AVAILABLE`/`COMPLETED`). Không sửa code hạ tầng DLC (loader/API/UI đã tổng quát đủ dùng cho `dlc-7` như DLC1-4/6) — chỉ thêm nội dung `src/content/dlc/dlc-7/`. Chỉ dùng activity type đã có (`reading`/`testcase-writer`/`case-study`/`bug-report`/`decision-table`), không cần đổi schema/component nào.

### 58.5 Nội dung DLC 4/6/7 hoàn tất + 1 bug hạ tầng có sẵn phát hiện lúc verify (2026-07-24)
`qe-content` soạn xong cả 3 gói (`src/content/dlc/dlc-4/`, `dlc-6/`, `dlc-7/`, mỗi gói 4 level/module + overlay `.en.json`) đúng thiết kế §56-58 — không sửa hạ tầng loader/API/UI.

Verify thật qua browser thật (Playwright, không chỉ gọi API) + Claude thật phát hiện 1 bug hạ tầng CÓ SẴN, không phải do 3 gói mới gây ra: `POST /api/grade/rubric-ai` (route chấm AI cho `testcase-writer`/`bug-report`/`prompt-writer`, dùng chung bởi Module Player chính VÀ Module Player DLC — xem §46.5) chỉ tra cứu module qua `getContentGraph()` (6 Hành Tinh chính), chưa từng tra `getDlcGraph()`. Hậu quả: MỌI activity `rubric-ai` trong BẤT KỲ gói DLC nào — kể cả các activity đã có từ DLC1/2/3 (`dlc1-ecommerce-1`, `dlc1-automotive-1`, `dlc2-privacy-engineering-1`, `dlc3-istqb-advanced-1`) — luôn trả 404 "Module not found", không bao giờ chấm được, không bao giờ cộng XP. Bug này tồn tại từ khi DLC1 lần đầu dùng `rubric-ai` (2026-07-12/13) nhưng không ai phát hiện vì không có test/verify nào từng thực sự CHẤM (không chỉ render) một activity `rubric-ai` trong ngữ cảnh DLC — `validate-content.mjs`/`npm run check` không thể bắt loại lỗi này (thuần runtime, cross-route).

Fix (`src/app/api/grade/rubric-ai/route.ts`): `findModuleById(getContentGraph(), moduleId) ?? findModuleById(getDlcGraph(), moduleId)` — main planets trước (đường phổ biến hơn), fallback DLC graph nếu không tìm thấy. Thêm 1 test hồi quy (`route.test.ts`) xác nhận fallback gọi đúng `getDlcGraph()` khi `getContentGraph()` miss.

Verify thật đầy đủ qua server+Postgres+Claude thật (dev-login `admin@qe-learner.local`): chơi hết end-to-end 7 module đại diện đủ 5 loại activity-2 mới (`testcase-writer`/`bug-report` rubric-ai thật, `case-study`, `quiz-match`, `decision-table`) — tất cả PASS 100/100, XP/moduleStatus đúng. Locale `en` verify qua cookie `qe-locale=en` thật. Dọn sạch dữ liệu test (XP + ActivityRun/ModuleProgress) khỏi tài khoản `admin@qe-learner.local` sau khi xong (tài khoản có tiến độ thật từ trước, không phải throwaway).

## 59. Lớp xã hội & quản trị: Admin dashboard + Notification + Nhóm thảo luận (thiết kế, 2026-07-25)

Yêu cầu người dùng (2026-07-25): (1) trang admin theo dõi học viên nào **online**, tiến độ ra sao, **push recommend** và **gửi thông báo** cho toàn bộ hoặc một vài học viên; (2) menu **Thông báo** cho học viên — bấm vào recommend đi **thẳng tới phần học** đó; (3) **Nhóm thảo luận** — admin tạo room + add user, thành viên chat với nhau, hỗ trợ link web/link video/emoji, **blink** ở menu khi có tin mới.

Đây là **lớp hạ tầng xã hội đầu tiên** của dự án — đúng thứ §32 (Capstone) đã ghi là "chưa có gì trong app hiện tại" khi hoãn peer review. Không phải nội dung học ⇒ không đi qua content-schema/`qe-content`.

### 59.1 Quyết định phạm vi đã xác nhận với người dùng (2026-07-25)
| Câu hỏi | Chốt |
|---|---|
| Cơ chế realtime | **Polling qua react-query** — không SSE, không WebSocket. Lý do: Next.js standalone + Docker, không cần custom server, hoạt động đúng khi scale >1 container mà không cần Postgres LISTEN/NOTIFY, dễ test. Trade-off nhận rõ: trễ tối đa vài giây. |
| Nguồn notification | **Cả 4**: admin gửi thủ công (broadcast/chọn user), admin recommend có deep link, **sự kiện hệ thống tự động**, tin nhắn nhóm chưa đọc. |
| Phạm vi chat | Auto-link URL + **nhúng video YouTube/Vimeo**, **emoji picker cơ bản**, **markdown cơ bản**. **KHÔNG** xoá tin nhắn (người dùng chủ động bỏ chọn) — không soft-delete, không moderation UI đợt này. |
| Admin dashboard | **Cả 4**: online/last-seen, tiến độ tổng quan (XP/badge/%), **trang chi tiết từng học viên**, **module đang học lúc này**. |

### 59.2 Mô hình dữ liệu (migration `social_layer`)
Thêm vào `prisma/schema.prisma` — 3 bảng mới + 1 enum + 2 field trên `User`:
- `User.lastSeenAt DateTime?` + `User.lastSeenModuleId String?` — presence (§59.3). Đặt trên `User` thay vì bảng `Presence` riêng: đúng 1 hàng/user, ghi đè liên tục, không cần history (admin chỉ cần "đang ở đâu **lúc này**").
- `Notification` — `userId`, `type` (enum), `title`, `body`, `linkHref String?`, `readAt DateTime?`, `createdByUserId String?`, `dedupeKey String?`, `createdAt`. Index `[userId, createdAt]` + `[userId, readAt]`; **`@@unique([userId, dedupeKey])`** phục vụ coalescing (§59.4).
- `NotificationType` enum: `ADMIN_MESSAGE` | `RECOMMENDATION` | `SYSTEM` | `ROOM_MESSAGE`.
- `DiscussionRoom` — `name`, `description?`, `createdByUserId`, `archivedAt?`.
- `RoomMember` — `roomId`, `userId`, `role` (`OWNER`|`MEMBER`), `lastReadAt?`, `@@unique([roomId, userId])`. `lastReadAt` là **nguồn sự thật duy nhất** của "chưa đọc" (đếm `RoomMessage.createdAt > lastReadAt`) — không có bảng read-receipt riêng.
- `RoomMessage` — `roomId`, `userId`, `body @db.Text`, `createdAt`, index `[roomId, createdAt]`. Body lưu **markdown thô** đúng như user gõ; mọi render/parse là việc của client (§59.5) ⇒ không mất thông tin, không cần migration khi đổi cách render.

`Notification`/`RoomMember`/`RoomMessage` đều `onDelete: Cascade` theo `userId` — xoá user là xoá sạch, khớp cách `ModuleProgress`/`ActivityRun` đã làm. `createdByUserId` để plain string (không FK), đúng tiền lệ `AiExtensionCode` §26.5.

### 59.3 Presence + badge "chưa đọc" = **một** endpoint heartbeat
`POST /api/presence/heartbeat` body `{ path: string }` → cập nhật `lastSeenAt = now()` + `lastSeenModuleId` (suy ra từ `path`, **parse ở server** — không tin client gửi moduleId tuỳ ý), trả về `{ unreadNotifications, rooms: [{ id, name, unread }] }`.

Gộp 1 request thay vì 3 (presence + đếm notification + đếm room) là quyết định có chủ đích: hook chạy trên **mọi trang** `(game)` mỗi 25s, tách ra thành 3 request sẽ nhân ba tải DB cho đúng một nhịp poll. Dùng `POST` (không phải `GET`) vì có side effect ghi DB.
- `PRESENCE_WINDOW_MS = 3 * 60_000` — `isOnline(lastSeenAt, now)` là hàm **pure** trong `src/lib/presence/index.ts`, unit test được, dùng chung cho cả admin dashboard (server) và badge UI.
- `moduleIdFromPath()` pure: `/module/2.1.3` → `2.1.3`, `/dlc/module/dlc7-x-1` → `dlc7-x-1`, còn lại → `null` (trang map/profile/settings không phải "đang học module nào").
- Hook `useHeartbeat()` sống trong `GameNav` (component duy nhất có mặt trên mọi trang `(game)`) — `refetchInterval: 25_000`, và **không** poll khi tab ẩn (mặc định `refetchIntervalInBackground: false` của react-query) ⇒ tab để quên không tự làm user "online" mãi.

### 59.4 Notification — coalescing + an toàn deep link
`src/lib/notifications/index.ts` (server-only):
- `createNotifications({ userIds, type, title, body, linkHref, createdByUserId, dedupeKey })` — `createMany` 1 lượt cho N user (broadcast tới toàn bộ học viên là 1 query, không N query).
- `notifyRoomMessage({ roomId, roomName, senderName, recipientUserIds, preview })` — **coalesce**: `dedupeKey = "room:<roomId>"`, dùng `upsert` theo `@@unique([userId, dedupeKey])` → mỗi (user, room) chỉ tồn tại **đúng 1** hàng notification, tin mới ghi đè `body`/`createdAt` và **reset `readAt = null`**. Không có coalescing thì 1 room sôi nổi sẽ đẩy hàng trăm hàng vào danh sách thông báo của mọi thành viên (rủi ro spam mà chính người dùng đã nêu khi chọn tuỳ chọn này).
- Sự kiện hệ thống (`SYSTEM`) hook vào **đúng 2 chỗ đã có sẵn**, sau khi transaction commit (không nằm trong `$transaction` — thất bại khi tạo notification tuyệt đối không được rollback tiến độ học đã ghi):
  1. `POST /api/progress/activity-run` — mỗi badge mới trong `newlyEarnedBadgeIds` → "Bạn vừa nhận huy hiệu …", link `/profile`.
  2. `POST /api/checkpoint/[checkpointId]` — checkpoint **trượt** → "Chưa vượt checkpoint …", link về chính trang checkpoint để làm lại.
- **An toàn deep link** (`src/lib/notifications/link.ts`, pure + unit test): `isSafeInternalHref()` chỉ chấp nhận đường dẫn **nội bộ tương đối** khớp allowlist prefix (`/map`, `/planet/`, `/module/`, `/dlc`, `/checkpoint/`, `/profile`, `/rooms`, `/notifications`) — chặn `javascript:`, `//evil.com` (protocol-relative), `http(s)://`, `\` và mọi thứ có `..`. Admin là người gõ link, nhưng notification hiển thị trên UI của **học viên khác** ⇒ vẫn phải coi là untrusted input (open-redirect/XSS qua `href`). Validate **cả** ở API (`POST /api/admin/notifications`, 400 nếu sai) **và** khi render (link không an toàn → render text thường, không phải `<a>`).

### 59.5 Nhóm thảo luận — authz, poll, render tin nhắn
- **Authz là bất biến cốt lõi**: mọi route `/api/rooms/[roomId]/*` yêu cầu **có hàng `RoomMember`** cho `(roomId, session.user.id)` → không có ⇒ **404** (không phải 403: không tiết lộ room tồn tại). Admin **không** được đọc room mình không thuộc — muốn xem thì tự add mình vào (hành động có dấu vết trong `RoomMember`), tránh backdoor đọc chat ngầm.
- Poll: `GET /api/rooms/[roomId]/messages?after=<messageId>` — `refetchInterval: 4_000` khi đang mở room; con trỏ theo **id tin cuối** (không phải timestamp) để tránh mất tin khi 2 tin cùng millisecond. Lần đầu (không `after`) trả 100 tin mới nhất theo thứ tự thời gian tăng.
- `POST /api/rooms/[roomId]/messages` body `{ body }` (1..4000 ký tự, trim, chặn rỗng) → tạo `RoomMessage`, cập nhật `lastReadAt` của **người gửi** (gửi = đã đọc), rồi `notifyRoomMessage` cho các thành viên **khác**.
- `POST /api/rooms/[roomId]/read` → `lastReadAt = now()` + đánh dấu đã đọc hàng `ROOM_MESSAGE` tương ứng. Client gọi khi mở room và khi có tin mới trong lúc đang xem.
- Render (`src/components/rooms/message-body.tsx`): dùng lại `MarkdownContent` (đã có, §54) cho markdown cơ bản + auto-link. Nhúng video: `parseVideoEmbed(url)` **pure** trong `src/lib/chat/video-embed.ts` — nhận `youtube.com/watch?v=`, `youtu.be/`, `youtube.com/shorts/`, `vimeo.com/<id>` → `{ provider, id, embedSrc }`; chỉ **1 link video đầu tiên** của tin nhắn được nhúng thành `<iframe>` (giới hạn có chủ đích: 10 link video trong 1 tin = 10 iframe = trang chết). Không nhúng gì khác (không unfurl trang web tuỳ ý — cần fetch server-side tới domain lạ, là bề mặt SSRF, ngoài phạm vi).
- Emoji: `src/components/rooms/emoji-picker.tsx` — mảng tĩnh ~48 emoji unicode thường dùng, chèn vào textarea tại con trỏ. Không thư viện emoji, không shortcode `:smile:` (gõ emoji trực tiếp vẫn hiện đúng vì DB/`@db.Text` là UTF-8).
- **Blink**: `GameNav` link "Nhóm thảo luận" thêm class animate (`animate-pulse` + dấu chấm màu) khi `unread > 0` từ heartbeat. Tôn trọng `prefers-reduced-motion` (CSS media query tắt animation, chấm đếm số vẫn hiện) — nhấp nháy là tín hiệu duy nhất thì người tắt motion sẽ không thấy gì.

### 59.6 Admin dashboard `/admin`
- `/admin` (server component, gate `isAdminEmail` y hệt `/admin/ai-codes` §26.7) — 4 thẻ tổng quan (tổng học viên / đang online / hoàn thành ≥1 module / tổng XP) + bảng học viên: tên/email, badge online, "đang ở" (`lastSeenModuleId` → tên module tra từ content graph), XP, số module hoàn thành + `%` toàn chương trình, số badge, last-seen. Tìm kiếm + sort ở **client** (số học viên của một hệ đào tạo nội bộ là hàng trăm, không phải hàng triệu ⇒ không cần phân trang server).
- Form gửi thông báo ngay trên dashboard: chọn "toàn bộ học viên" hoặc tick từng user + tiêu đề/nội dung + (tuỳ chọn) deep link. Loại `ADMIN_MESSAGE`, hoặc `RECOMMENDATION` khi có link — chọn link qua **combobox module thật** (danh sách phẳng từ `getContentGraph()` + `getDlcGraph()` render sẵn vào page, không cần API riêng) ⇒ admin không phải gõ tay `/module/2.1.3`.
- `/admin/learners/[userId]` — chi tiết 1 học viên: XP/badge/track, tiến độ theo từng hành tinh/level, module đang IN_PROGRESS, điểm từng activity (`ActivityRun` best score), kết quả checkpoint (đặc biệt là **trượt** — đó chính là tín hiệu để recommend), + form recommend prefill sẵn userId.
- `/admin/rooms` — tạo room, xem danh sách room + số thành viên/tin nhắn, add/remove thành viên.
- API admin: `GET /api/admin/learners`, `GET /api/admin/learners/[userId]`, `POST /api/admin/notifications`, `GET|POST /api/admin/rooms`, `POST /api/admin/rooms/[roomId]/members` (`{ action: "add"|"remove", userIds }`). Tất cả gate 401 (chưa đăng nhập) → 403 (không phải admin) theo đúng thứ tự và pattern §26.5.

### 59.7 Nav, route, i18n
- `GameNav` thêm 2 link cho **mọi** user — 🔔 `/notifications` (badge số chưa đọc) và 💬 `/rooms` (blink khi có tin mới) — và 1 link 🛡 `/admin` **chỉ khi** admin. `GameNav` là client component nên nhận `isAdmin` qua prop từ `(game)/layout.tsx` (server, đã có `session`) — không gọi API để biết mình có phải admin.
- `middleware.ts` matcher thêm `/notifications/:path*` + `/rooms/:path*` (`/admin/:path*` đã có).
- i18n: dịch **nav labels + chrome của `/notifications` và `/rooms`** (2 trang học viên nhìn thấy). Trang `/admin/*` **chỉ tiếng Việt** — đúng tiền lệ `/admin/ai-codes` (§26.7 không dịch): công cụ nội bộ cho 1-3 người admin, dịch là chi phí không tương xứng. Ghi rõ để không bị coi là bỏ sót.

### 59.8 Không làm đợt này (ghi rõ, không giấu)
Xoá/sửa tin nhắn (người dùng bỏ chọn), typing indicator, đọc-bởi-ai (read receipt chi tiết), upload file/ảnh, DM 1-1 (chỉ có room nhiều người), user tự tạo room, unfurl preview trang web tuỳ ý, push notification trình duyệt/email, phân trang server cho danh sách học viên, i18n cho `/admin/*`.

### 59.9 Kiểm thử
- Pure unit: `isSafeInternalHref` (gồm đủ các vector `javascript:`/`//`/`..`), `parseVideoEmbed` (4 dạng URL + URL không phải video), `isOnline`/`moduleIdFromPath`.
- Route test (mock `auth` + `prisma`, mirror §26.5 test): 401/403 cho toàn bộ route admin; **non-member nhận 404** khi đọc/gửi tin trong room (bất biến §59.5); `POST /api/admin/notifications` **400** khi `linkHref` không an toàn.
- Component test: danh sách notification (đã đọc/chưa đọc, link an toàn vs không), 1 tin nhắn có markdown + link video.
- Verify thật (không chỉ mock, theo đúng quy tắc CLAUDE.md cho vùng authz/ghi dữ liệu): server + Postgres thật, 2 tài khoản (1 admin, 1 học viên) — admin gửi recommend → học viên thấy badge → bấm vào tới đúng module; admin tạo room + add 2 user → chat 2 chiều thấy nhau + blink; thử đọc room bằng tài khoản không phải thành viên → 404.

---

## 60. Design system "board" (thay §9, 2026-08-15)

Yêu cầu trực tiếp của người dùng: **"theme y hệt sde-learner nhưng phải giữ layout
của các hành tinh"**. §9 (chủ đề vũ trụ, nền gradient + sao) được thay bằng bảng
màu/bề mặt/chuyển động của `~/projects/sysdev-learner`; **bố cục** thì giữ nguyên.

### 60.1 Bảng màu (nguồn sự thật: `src/app/globals.css`)
| Token | Hex | Nghĩa — chỉ 1 nghĩa duy nhất |
|---|---|---|
| `board` / `board-raised` | `#05080f` / `#0a1120` | nền bo mạch / rãnh chìm (track, ô nhập, code block) |
| `panel` / `panel-hi` | `#0d1626` / `#142238` | mặt panel / panel được nhấn mạnh |
| `hairline` | `#1e2f4a` | đường viền 1px |
| `copper` / `copper-dim` | `#b87333` / `#6b4420` | đường mạch đồng (đường quỹ đạo trên bản đồ) |
| `ink` / `ink-dim` / `ink-faint` | `#e6edf7` / `#93a4bd` / `#5b6b85` | chữ chính / phụ / mờ |
| `signal` | `#22d3ee` | dữ liệu, primary, "đang sẵn sàng" |
| `power` | `#f59e0b` | đang chạy / "chưa đạt" |
| `ok` | `#22c55e` | đạt / khoẻ |
| `fault` | `#ef4444` | lỗi thật (không dùng cho "làm sai bài") |
| `auto` | `#a78bfa` | tự động hoá / AI |

**Dark-only** (chốt với người dùng): không còn light token, không còn `.dark`
override, không còn `ThemeToggle`/`theme-script`. `<html class="dark">` để tĩnh
chỉ để các utility `dark:` còn sót trong vài component vẫn resolve.

**Cầu nối quan trọng**: token shadcn (`--background`, `--card`, `--primary`, …)
**giữ nguyên tên** nhưng trở thành alias trỏ vào bảng trên. Đó là lý do ~60 file
đổi da cùng lúc mà không phải sửa từng class — `bg-card` thành panel graphite,
`text-muted-foreground` thành `ink-dim`, `bg-primary` thành signal cyan.

`--planet-accent-1..6` vẫn tồn tại và vẫn là "mỗi hành tinh 1 tông màu", chỉ đổi
giá trị sang 6 accent của bảng màu này (cyan/green/amber/violet/sky/pink). Chữ
trên đĩa hành tinh dùng `text-board` (gần đen), không phải trắng — cả 6 accent
đều sáng nên đen-trên-accent mới là chiều tương phản đúng.

### 60.2 Bề mặt & nhãn
- `.panel` — viền hairline + nền panel trong mờ + **inset highlight 1px ở cạnh
  trên** + đổ bóng sâu. Chính đường inset đó làm card "được chiếu sáng từ trên"
  thay vì là hình chữ nhật phẳng. `Card` dùng luôn class này.
- `.panel-hi` — bản được cấp nguồn: viền signal + quầng sáng. Dùng cho dialog.
- `.silkscreen` — nhãn mono, in hoa, letter-spacing rộng, `ink-faint` (eyebrow
  trên mọi h1 của trang).
- `.terminal` — mono, tắt ligature (log, output).
- Nền app: vẽ trên `body` — bloom cyan từ mép trên + lưới khắc 44px,
  `background-attachment: fixed` ⇒ mọi trang chung một mặt nền, không cần
  component nền riêng (`Starfield` đã xoá).

### 60.3 Chuyển động chữ ký
`led-breathe` · `trace-flow` · `caret-blink` · `rise-in` · `pulse-ok` ·
`pulse-fault` · `pulse-warn`. Tất cả nằm dưới block
`@media (prefers-reduced-motion: reduce)` cuối `globals.css` — tắt chuyển động,
**giữ nguyên thông tin**.

Nơi dùng có chủ đích:
- **Landing** (`TestRunLog`): log một lượt chạy test tự gõ ra, kết thúc bằng con
  trỏ nhấp nháy. Đây là bản QE của boot log sde-learner: BVA tìm ra bug thật →
  mentor giải thích vì sao. Đó chính là sản phẩm thu nhỏ.
- **Bản đồ**: đường quỹ đạo giữa 2 hành tinh vẽ bằng đồng; hành tinh trước
  `COMPLETED` thì có **dòng điện chạy** (`trace-flow`) sang hành tinh sau.
  Animation là chỉ báo trạng thái, không phải trang trí.
- **Module player**: panel **pulse xanh** khi đúng, **pulse hổ phách** khi chưa
  đạt (`pulse-warn` chứ không phải `pulse-fault` — sai một bài trong lộ trình
  học là "chưa đạt, làm lại", không phải sự cố), kèm viền giữ màu trong lúc hiện
  kết quả để người bật reduced-motion vẫn nhận được đúng tín hiệu.
- **Led** (`src/components/ui/led.tsx`): đèn trạng thái, luôn đi kèm chữ; màu
  không bao giờ là kênh thông tin duy nhất.

### 60.4 Cái KHÔNG mang sang (chủ đích)
Bố cục PCB của sde-learner (chip + chân IC + lưới bo mạch làm layout bản đồ).
Bản đồ vẫn là **chòm sao 6 hành tinh** đúng §6.5, `PlanetMap` giữ nguyên vị trí
node, hợp đồng DOM (`data-testid`/`data-status`/`data-slug`) và toàn bộ test cũ.

Sửa kèm 1 **bug hình học có sẵn** phát hiện khi đổi da: toạ độ node là % của
container (0-100 cả 2 trục) nhưng viewBox của svg đường quỹ đạo là 100×62.5 ⇒
`y` phải nhân `0.625`. Trước đây đường nối vẽ lệch hẳn khỏi các node (không ai
để ý vì nó mờ và đứt nét); nay mỗi đoạn còn được cắt hụt `NODE_GAP = 5.5` đơn vị
mỗi đầu để không chạy đè lên đĩa hành tinh và nhãn.

### 60.5 Kiểm thử đã chạy
`typecheck` / `lint` / `test` **880/880 PASS**. Tự chạy app thật (Docker dev
container + Postgres thật, dev-login tài khoản admin) và chụp lại **15 màn**:
landing, signin, onboarding, map, planet, module (lý thuyết + activity + màn
feedback đúng), profile, settings, help, dlc, rooms, notifications, admin.

Assertion về màu trong test được cập nhật theo **nghĩa** chứ không theo hue
(`toMatch(/-ok/)` thay cho `/emerald/`) — đổi palette sau này không làm vỡ test,
nhưng nối sai *nghĩa* (điểm tuyệt đối hiển thị như lỗi) thì vẫn vỡ.
