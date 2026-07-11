# `qe-sandbox-runner` — Docker code sandbox image

See `docs/DESIGN.md` §27 for the full design. This directory holds the
**separate, minimal** Docker image used ONLY to run learner-submitted
`code-sandbox` test code (currently used by module `2.3.1`) — it is not part
of the main app's `Dockerfile`/`docker-compose.yml` build.

## Build (required before the feature works)

```sh
docker build -t qe-sandbox-runner:latest docker/sandbox/
```

This must be built **once** — locally for local dev, or as a CI/deploy step
before the app is expected to serve `code-sandbox` activities. It is
intentionally NOT built automatically by `npm run dev`/`npm run build`/the
main app's Docker build: a fresh container is spun up from this image **per
grading run** (`src/lib/sandbox/run.ts`, via `dockerode`), which is a
different lifecycle from the long-running app container.

## Why a separate image, not part of the main `Dockerfile`

- The main app's `Dockerfile` builds the Next.js app image (a long-running
  service). This image is a throwaway per-run sandbox — conflating the two
  would make every app rebuild also rebuild (and every app container also
  ship) a sandbox runtime it never itself executes.
- Keeping the sandbox image minimal (nothing beyond the Node runtime) keeps
  its attack surface small — see the `HostConfig` hardening in
  `src/lib/sandbox/run.ts` (`NetworkMode: "none"`, memory/CPU/PID limits,
  read-only rootfs, non-root user) for the rest of the sandboxing story.

## Configuring which image is used

`src/lib/sandbox/run.ts` reads the image name from the `SANDBOX_IMAGE`
environment variable, defaulting to `qe-sandbox-runner:latest` (matching the
tag used in the build command above). Set `SANDBOX_IMAGE` to point at a
different tag/registry path (e.g. a pushed image in a real deployment)
without touching any code.

## Docker-outside-of-Docker (DooD) in production

If/when the main app itself runs inside a container (the repo-root
`Dockerfile`), it needs the HOST's `/var/run/docker.sock` mounted in to be
able to create sandbox containers at all — see docs/DESIGN.md §27.6 for the
accepted trade-off and its documented limitation. Not relevant for local dev
(the app runs directly via `npm run dev` on the host, which already has
Docker Desktop/Engine available).
