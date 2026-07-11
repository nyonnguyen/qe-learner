import { PassThrough } from "node:stream";

import Docker from "dockerode";

// ---------------------------------------------------------------------------
// Docker code sandbox — low-level container runner (docs/DESIGN.md §27.5).
//
// SERVER-ONLY, Node runtime only (uses `dockerode`, which talks to the
// Docker Engine API over the local unix socket / TCP — never shells out to
// `docker` via `child_process`, so there is no shell to inject into). This
// module is intentionally "dumb" — it knows nothing about the QE-Learner
// grading contract (no assert()/harness concepts here, see `./harness.ts`);
// it just runs an arbitrary Node script INSIDE a locked-down container and
// reports back what happened. `./harness.ts` builds the actual script and
// interprets the result; `src/app/api/sandbox/run-code-test/route.ts` is the
// only HTTP-facing caller.
//
// Image: configurable via `SANDBOX_IMAGE` env var (default
// "qe-sandbox-runner:latest") — see `docker/sandbox/Dockerfile` for what it
// contains (just `node:22-alpine` + a non-root `USER node`, nothing else).
// That image must be built once (locally or in CI) before this works — see
// `docker/sandbox/README.md`. This module does NOT build the image itself
// (build is a deploy/CI-time concern, not a request-time concern).
//
// Single-instance limitation (docs/DESIGN.md §27.5): the concurrency limiter
// (`./concurrency.ts`) that should sit in front of this function is
// in-process/in-memory — it only protects a single running app instance,
// not a horizontally-scaled deployment. Acceptable at the project's current
// scale; revisit if/when scaling out.
// ---------------------------------------------------------------------------

export interface SandboxRunResult {
  /** Container exit code. `null` only if the container was killed via
   * timeout AND Docker never reported a final status code within the grace
   * window (should be rare — treat the same as a non-zero/failed run). */
  exitCode: number | null;
  /** Combined stdout+stderr, truncated to `MAX_OUTPUT_CHARS`. */
  output: string;
  /** Whether the hard Node-side timeout fired (container was killed by us,
   * not by its own exit) — independent of `exitCode`. */
  timedOut: boolean;
  /** Whether `output` was truncated (i.e. the real combined output was
   * longer than `MAX_OUTPUT_CHARS`). */
  truncated: boolean;
}

export const DEFAULT_SANDBOX_TIMEOUT_MS = 5000;
const MAX_OUTPUT_CHARS = 4000;
/** Grace window to wait for Docker to confirm a killed container's final
 * status after we've already decided it timed out — bounded so a wedged
 * Docker daemon can't hang this function forever. */
const KILL_GRACE_MS = 2000;
/** Fallback bound (NOT a mandatory wait — see the `attachStream` "end"/
 * "close" race below) for how long to wait for the attach stream to finish
 * flushing before giving up and reading whatever arrived. */
const FLUSH_SETTLE_MS = 300;

let dockerClient: Docker | undefined;

/** Lazy singleton — avoids opening a socket connection at module-import time
 * (relevant for tests that import this file's pure helpers without ever
 * calling `runInSandbox`). */
function getDockerClient(): Docker {
  if (!dockerClient) {
    dockerClient = new Docker();
  }
  return dockerClient;
}

export function getSandboxImage(): string {
  return process.env.SANDBOX_IMAGE || "qe-sandbox-runner:latest";
}

/** `docker version` equivalent — used by test files (and could be used by a
 * health-check route later) to decide whether Docker is reachable at all,
 * so Docker-dependent tests can skip cleanly instead of hard-failing in an
 * environment with no Docker access (docs/DESIGN.md §27.8 test guidance). */
export async function isDockerAvailable(): Promise<boolean> {
  try {
    await getDockerClient().ping();
    return true;
  } catch {
    return false;
  }
}

/** Whether `getSandboxImage()` has actually been built/pulled locally — see
 * `docker/sandbox/README.md` (`docker build -t qe-sandbox-runner:latest
 * docker/sandbox/`). Used by Docker-dependent tests to skip cleanly (rather
 * than failing with a confusing "no such image" error) when Docker is
 * running but the sandbox image hasn't been built yet. */
export async function isSandboxImageAvailable(): Promise<boolean> {
  try {
    await getDockerClient().getImage(getSandboxImage()).inspect();
    return true;
  } catch {
    return false;
  }
}

/**
 * Run `script` (a full Node script, passed as a `node -e` argv element —
 * see the comment inside for why not stdin) inside a fresh, network-less,
 * resource-capped, non-root, auto-removed container. Never
 * throws for "the learner's code misbehaved" cases (bad exit code, timeout,
 * crash) — those all come back as a normal `SandboxRunResult`. It CAN throw
 * for genuine infra errors (Docker daemon unreachable, image missing) —
 * callers (the route) must catch and turn those into a clean 500.
 */
export async function runInSandbox(
  script: string,
  timeoutMs: number = DEFAULT_SANDBOX_TIMEOUT_MS
): Promise<SandboxRunResult> {
  const docker = getDockerClient();

  // The script is passed as a `node -e <script>` argv element — NOT fed over
  // stdin. This is a deliberate design choice, not just a preference:
  //
  // An earlier version fed the script via stdin (`Cmd: ["node",
  // "--input-type=commonjs", "-"]`, `container.attach({..., stdin: true,
  // hijack: true})`, then `.write(script)`/`.end()`). That hit a genuine,
  // confirmed-by-hand `dockerode`/`docker-modem` footgun: `Modem.dial()`
  // reuses the SAME attach-options object both to build the querystring
  // (correct/intended) AND — only because `attach` is a POST request — as a
  // JSON request-body fallback (`JSON.stringify(opts._body || opts)`) when
  // no explicit `_body` is given. That serialized our own
  // `{stream,stdin,stdout,stderr,hijack}` flags and wrote them to the
  // request, which — once the connection is hijacked into a raw socket —
  // became the FIRST bytes of the container's stdin, ahead of our actual
  // script (observed intermittently as a `SyntaxError` from garbage JSON
  // prepended to the script). Suppressing that by passing an explicit empty
  // `_body: {}` fixed the corruption but broke the request in a WORSE way:
  // with no body written at all, Node's http client never flushed the
  // request headers, and `container.attach()` hung forever (confirmed by
  // hand — every attempt hit `container.attach()` and never resolved).
  //
  // Passing the script via `Cmd` instead sidesteps this whole class of bug:
  // no stdin, no hijack, no half-close semantics needed at all. Reading
  // output only needs the library's own basic documented `attach()` usage
  // (`{stream: true, stdout: true, stderr: true}`, no `stdin`/`hijack`) —
  // the exact pattern shown first in the dockerode README, which doesn't
  // touch any of the above. `node -e` receives the string as a literal argv
  // element via the Docker Engine API's JSON `Cmd` array (no shell involved
  // at any point — nothing to inject into), so arbitrary script content
  // (quotes, backslashes, newlines) passes through as raw bytes unmodified.
  // `MemorySwap` MUST be set equal to `Memory` — otherwise Docker's default
  // (letting the container swap up to an ADDITIONAL `Memory`-sized amount,
  // cgroup v2 `memory.swap.max` on top of `memory.max`) lets a memory-bomb
  // script swap-thrash for a long, unpredictable time before the kernel OOM
  // killer actually fires, instead of an immediate, reliable OOM-kill.
  // Verified by hand (2026-07-11, see docs/DESIGN.md §27.9): WITHOUT this,
  // an unbounded `while(true) chunks.push(Buffer.alloc(50MB))` loop kept
  // running (swapping) past 600GB of nominal allocation before finally
  // getting OOM-killed; WITH `MemorySwap` pinned equal to `Memory` (i.e. zero
  // additional swap), the same script is reliably OOM-killed within ~5-8s
  // with `OOMKilled: true`. The outer Node-side timeout below is still the
  // hard backstop regardless (a "soft"/slow memory limit alone would NOT
  // have been sufficient), but this fix makes the memory limit behave the
  // way §27.5 originally documented it ("bị OOM-kill bởi giới hạn Memory")
  // instead of silently relying on the timeout to paper over it.
  const memoryLimitBytes = 128 * 1024 * 1024;
  const container = await docker.createContainer({
    Image: getSandboxImage(),
    Cmd: ["node", "-e", script],
    Tty: false,
    HostConfig: {
      NetworkMode: "none",
      Memory: memoryLimitBytes,
      MemorySwap: memoryLimitBytes,
      NanoCpus: 500_000_000,
      PidsLimit: 64,
      ReadonlyRootfs: true,
      Tmpfs: { "/tmp": "size=16m" },
      AutoRemove: true,
    },
  });

  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];

  // Attach BEFORE start (mirrors `docker run`) so no early output is missed.
  // Non-TTY containers multiplex stdout/stderr into one stream with 8-byte
  // frame headers — `demuxStream` splits them back apart.
  const attachStream = await container.attach({ stream: true, stdout: true, stderr: true });
  const stdoutPass = new PassThrough();
  const stderrPass = new PassThrough();
  docker.modem.demuxStream(attachStream, stdoutPass, stderrPass);
  stdoutPass.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
  stderrPass.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

  await container.start();

  const waitPromise = container.wait();

  let timedOut = false;
  let exitCode: number | null;

  const raced = await Promise.race([
    waitPromise.then((r: { StatusCode: number }) => ({ kind: "exited" as const, statusCode: r.StatusCode })),
    new Promise<{ kind: "timeout" }>((resolve) => setTimeout(() => resolve({ kind: "timeout" }), timeoutMs)),
  ]);

  if (raced.kind === "timeout") {
    timedOut = true;
    try {
      await container.kill();
    } catch (err) {
      // The container may have exited/been auto-removed in the tiny window
      // between the race "losing" and us calling kill() — dockerode throws
      // with `statusCode` 404 ("no such container") or 409 ("is not
      // running") for that. Both mean the container is already gone, which
      // is exactly the outcome we wanted; anything else is a real error.
      const statusCode = (err as { statusCode?: number } | undefined)?.statusCode;
      if (statusCode !== 404 && statusCode !== 409) throw err;
    }

    // Reuse the already-pending `waitPromise` (tied to this container's
    // wait) instead of polling — it resolves once Docker confirms the kill
    // actually stopped the container. Bounded by a grace timeout so a
    // wedged daemon can't hang this function forever.
    exitCode = await Promise.race([
      waitPromise.then((r: { StatusCode: number }) => r.StatusCode),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), KILL_GRACE_MS)),
    ]);
  } else {
    exitCode = raced.statusCode;
  }

  // Let any already-in-flight output frames finish arriving before reading
  // the accumulated buffers. Prefer waiting for the attach stream to
  // actually signal it's done (`end`/`close`, fired once Docker closes the
  // connection after the container exits/is removed) over a blind fixed
  // sleep — under load (many containers created back-to-back, e.g. this
  // project's own test suite running several `runInSandbox` calls in quick
  // succession) a short fixed sleep was observed to occasionally read the
  // buffers a moment too early and miss the last chunk. Still bounded by
  // `FLUSH_SETTLE_MS` as a fallback in case neither event fires for some
  // other reason.
  await new Promise<void>((resolve) => {
    const finish = () => resolve();
    attachStream.once("end", finish);
    attachStream.once("close", finish);
    setTimeout(finish, FLUSH_SETTLE_MS);
  });

  const combined = Buffer.concat([...stdoutChunks, ...stderrChunks]).toString("utf-8");
  const truncated = combined.length > MAX_OUTPUT_CHARS;
  const output = truncated ? combined.slice(0, MAX_OUTPUT_CHARS) : combined;

  return { exitCode, output, timedOut, truncated };
}
