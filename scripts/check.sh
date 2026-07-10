#!/usr/bin/env bash
# scripts/check.sh — chạy typecheck + lint + unit test (mirror của `npm run check`).
# Dùng chung mọi nơi (local, CI). Xem docs/WORKFLOW.md §3.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

echo "==> typecheck"
npm run typecheck

echo "==> lint"
npm run lint

echo "==> unit test"
npm run test

echo "==> OK"
