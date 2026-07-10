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

npm run build

rm -rf .next/standalone/public .next/standalone/.next/static
cp -r public .next/standalone/public
mkdir -p .next/standalone/.next
cp -r .next/static .next/standalone/.next/static

PORT="${PORT:-3100}" exec node .next/standalone/server.js
