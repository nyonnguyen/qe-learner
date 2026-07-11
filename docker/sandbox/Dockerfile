# syntax=docker/dockerfile:1
# qe-sandbox-runner — the Docker image used to run learner-submitted
# `code-sandbox` test code (docs/DESIGN.md §27.5). This is a SEPARATE,
# minimal image from the main app's `Dockerfile` at the repo root — it is
# NOT built as part of `docker-compose.yml`/the main app's CI Docker build
# (deliberately a separate concern: this image is the thing that gets a
# fresh container spun up PER GRADING RUN via `dockerode`
# (`src/lib/sandbox/run.ts`), not a long-running service).
#
# Build once locally (or in CI) before the code-sandbox feature works:
#   docker build -t qe-sandbox-runner:latest docker/sandbox/
#
# `src/lib/sandbox/run.ts` references the image name via the `SANDBOX_IMAGE`
# env var (default "qe-sandbox-runner:latest", matching the tag above) — so
# a different tag/registry path can be swapped in later (e.g. a real
# registry path in production) without any code change.
#
# Base: `node:22-alpine` — small, and ships a non-root `node` user (uid 1000)
# out of the box, so `USER node` below needs no extra `useradd`/`groupadd`
# step (unlike the main app's Dockerfile, which creates its own user because
# `node:22-slim` doesn't ship one). No extra packages installed — the
# sandbox only needs to run `node` with the script passed as a `-e` argv
# element (`Cmd: ["node", "-e", script]` in `run.ts` — see that file's
# comment for why not stdin); nothing else ever executes in this container.
FROM node:22-alpine
USER node
