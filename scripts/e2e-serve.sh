#!/usr/bin/env bash
# scripts/e2e-serve.sh — build + chạy server production (standalone) cho Playwright.
#
# Lý do không dùng `next start` trực tiếp: khi `next.config.ts` có
# `output: "standalone"`, `next start` KHÔNG kích hoạt middleware đúng cách
# (route (game) sẽ không bị chặn dù chưa đăng nhập) — đã xác nhận thủ công lúc
# scaffold (xem docs/lessons/LESSONS-LEARNED.md). Server chuẩn cho standalone
# là `node .next/standalone/server.js`, cần copy thêm `public/` và
# `.next/static/` (Next.js không tự copy 2 thư mục này vào standalone output).
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Test seam (docs/DESIGN.md §17): e2e suite hardcodes fixture ids
# (`fxa-1-1`, `fxb-1-1`, ...) — force the fixture regardless of what real
# content exists on disk in `src/content/planets/` at the time e2e runs.
export CONTENT_SOURCE=fixture

PORT="${PORT:-3100}"
# AUTH_URL must match this server's real address (lesson: trustHost/0.0.0.0,
# docs/lessons/LESSONS-LEARNED.md) — without it, Auth.js's own post-signIn
# redirect points at http://0.0.0.0:<port>/... which no real browser can
# reach. Only current e2e specs happen not to hit this (they navigate
# manually after the dev-login callback instead of letting the browser
# follow the redirect), but set it correctly anyway so this script keeps
# matching real deployment behavior.
export AUTH_URL="http://localhost:${PORT}"

npm run build

rm -rf .next/standalone/public .next/standalone/.next/static
cp -r public .next/standalone/public
mkdir -p .next/standalone/.next
cp -r .next/static .next/standalone/.next/static

exec node .next/standalone/server.js
