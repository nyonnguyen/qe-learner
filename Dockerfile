# syntax=docker/dockerfile:1
# QE-Learner — multi-stage Docker build.
# Stage `dev` (docs/DESIGN.md §11): container tiện dụng cho local dev khi môi
# trường native (Node/npm trên máy host) xung đột hoặc thiếu dependency —
# dùng qua `docker compose up app` (hot-reload, source mount qua volume).
# Stage `deps`→`builder`→`runner` bên dưới là build production/release.

# ---------------------------------------------------------------------------
FROM node:22-slim AS dev
WORKDIR /app
# node:22-slim thiếu openssl -> Prisma không detect được libssl, defaulting sai engine.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
EXPOSE 3000
CMD ["sh", "-c", "npx prisma generate && npx prisma migrate deploy && npm run dev"]

# ---------------------------------------------------------------------------
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

# ---------------------------------------------------------------------------
FROM node:22-slim AS builder
WORKDIR /app
# node:22-slim thiếu openssl -> Prisma không detect được libssl, defaulting sai
# engine target lúc `prisma generate` ("debian-openssl-1.1.x") — trong khi
# stage `runner` (có cài openssl 3.0 thật) cần "debian-openssl-3.0.x". Bug
# này CHỈ lộ ra khi chạy thật container (`docker run`), không phải lúc build
# — xem lesson "Prisma OpenSSL engine mismatch across Docker build stages".
# `binaryTargets` tường minh trong schema.prisma là lớp phòng thủ thứ 2 dù
# stage này giờ đã cài đúng openssl.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build

# ---------------------------------------------------------------------------
FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

# node:22-slim thiếu openssl -> Prisma không detect được libssl, defaulting sai engine.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs nextjs

# App server — Next.js standalone output (nhẹ, chỉ chứa deps thực sự dùng runtime).
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Prisma CLI + schema — cần để `prisma migrate deploy` chạy lúc khởi động.
#
# LESSON (docs/lessons/LESSONS-LEARNED.md, [2026-07-04] "Docker runner stage
# thiếu transitive deps"): copy cherry-pick chỉ `node_modules/prisma` +
# `node_modules/@prisma` KHÔNG đủ — `@prisma/config` kéo theo `effect`,
# `c12`, `deepmerge-ts`... khiến container crash lúc `docker run` với
# "Cannot find module 'effect'" (chỉ phát hiện được bằng cách CHẠY THẬT
# container, `docker build` thành công không chứng minh gì về runtime).
# Fix: copy toàn bộ `node_modules` từ stage `builder` (đã `npm ci` đầy đủ)
# thay vì cherry-pick — đơn giản, chắc chắn đủ transitive deps, đánh đổi
# image nặng hơn (bao gồm cả devDependencies) so với standalone thuần.
# LESSON (docs/lessons/LESSONS-LEARNED.md, [2026-07-11] "Prisma runtime write
# permission under non-root USER"): `node_modules` (owned by `root` from the
# `builder` stage) stayed root-owned here even after switching to `USER
# nextjs` below — `prisma migrate deploy` needs to WRITE inside
# `node_modules/@prisma/engines` at container start (engine checksum/cache)
# and crashed with "Can't write to /app/node_modules/@prisma/engines" —
# caught by actually RUNNING the container, not just `docker build`. `--chown`
# on every COPY into this non-root image, not just the standalone/static ones.
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

USER nextjs
EXPOSE 3000

CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && node server.js"]
