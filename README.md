# QE-Learner

WebApp "vừa chơi vừa học" đào tạo Quality Engineering. Xem `docs/DESIGN.md`
(kiến trúc), `docs/PLAN.md` (tiến độ), `docs/WORKFLOW.md` (quy trình làm việc).

## Stack

Next.js 15 (App Router) + TypeScript strict + Tailwind v4 + shadcn/ui +
Framer Motion · Zustand + TanStack Query · Prisma + PostgreSQL 16 · Auth.js
(NextAuth v5) · Zod · Vitest + Testing Library + Playwright.

## Chạy local

Copy file env mẫu trước (dev login hoạt động ngay không cần OAuth/AI keys):

```bash
cp .env.example .env
```

### Cách 1 — native (khuyến nghị nếu môi trường ổn định)

**Yêu cầu:** Node 22+ (khuyến nghị) hoặc 23, npm, Docker (chỉ để chạy Postgres).

1. Cài dependencies:

   ```bash
   npm install
   ```

2. Khởi động Postgres (chỉ database):

   ```bash
   docker compose up -d db
   ```

   Không có Docker? Dùng Postgres 16 native và trỏ `DATABASE_URL` trong `.env`
   vào instance đó.

3. Migrate database:

   ```bash
   npx prisma migrate dev
   ```

4. Chạy dev server:

   ```bash
   npm run dev
   ```

   Mở [http://localhost:3000](http://localhost:3000).

### Cách 2 — toàn bộ trong Docker (khi môi trường host xung đột/thiếu dependency)

Không cần cài Node/npm/deps trên máy — app + Postgres chạy trong container,
source code mount qua volume nên sửa code vẫn hot-reload như native:

```bash
docker compose up app
```

Lần đầu chạy sẽ tự `npm ci` (trong image), `prisma generate`, `prisma migrate
deploy` rồi khởi động `npm run dev`. Mở [http://localhost:3000](http://localhost:3000).
Sửa `package.json` (thêm dependency mới) thì chạy lại `docker compose up
--build app` để rebuild layer `npm ci`.

### Đăng nhập khi phát triển (Dev login)

Không cần đăng ký Google/GitHub OAuth app để chạy thử: khi
`NODE_ENV !== 'production'` (mặc định lúc `npm run dev`) hoặc
`ENABLE_DEV_LOGIN=1`, trang `/auth/signin` hiện thêm nút **"Dev login"** — đăng
nhập tức thì bằng một user giả lập (tạo/dùng lại qua email), không cần mật
khẩu hay provider ngoài. Đây là Credentials provider chỉ bật ở dev/staging
(xem `src/lib/auth/index.ts`, docs/DESIGN.md §8).

Muốn test Google/GitHub OAuth thật: điền `GOOGLE_ID`/`GOOGLE_SECRET` hoặc
`GITHUB_ID`/`GITHUB_SECRET` trong `.env`.

## Scripts

| Lệnh | Mô tả |
|---|---|
| `npm run dev` | Dev server (Turbopack) |
| `npm run build` | Build production |
| `npm run start` | Chạy bản build production |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Unit/component test (Vitest) |
| `npm run test:e2e` | E2E test (Playwright) |
| `npm run check` | typecheck + lint + test (dùng trong CI) |
| `npm run validate:content` | Validate content curriculum theo Zod schema |
| `npm run new:module` | Sinh khung file nội dung module mới |

`scripts/check.sh` là bản shell tương đương `npm run check`, dùng chung local/CI.

## Database (Prisma)

Schema: `prisma/schema.prisma` (User/Auth.js models + ModuleProgress,
ActivityRun, UserBadge, CheckpointResult — xem docs/DESIGN.md §4). Nội dung
curriculum (planet/level/module/activity) KHÔNG lưu ở DB — là static content
trong `src/content`, validate bằng `npm run validate:content`.

## Docker

`Dockerfile` có 2 nhóm stage:
- `dev`: container tiện dụng cho local dev (xem Cách 2 ở trên), dùng qua
  `docker compose up app`.
- `deps → builder → runner`: build production (multi-stage, Next.js
  `output: "standalone"`), dùng khi build/deploy release image — xem
  docs/DESIGN.md §11 và `.github/workflows/`.
