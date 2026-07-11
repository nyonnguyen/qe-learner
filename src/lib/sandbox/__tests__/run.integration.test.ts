import { describe, expect, it } from "vitest";

import { isDockerAvailable, isSandboxImageAvailable, runInSandbox } from "../run";

// ---------------------------------------------------------------------------
// REAL Docker integration tests (docs/DESIGN.md §27.8) — deliberately NOT
// mocking `dockerode`: this file's whole point is proving `runInSandbox()`
// actually behaves correctly against a real Docker daemon (normal exit,
// thrown error, hard timeout+kill, network isolation). Mocking Docker away
// here would defeat the purpose entirely.
//
// Guarded so `npm run check`/CI environments without Docker access don't
// hard-fail: skips cleanly (not a failure) if Docker isn't reachable, or if
// the `qe-sandbox-runner` image hasn't been built yet
// (`docker build -t qe-sandbox-runner:latest docker/sandbox/`).
// ---------------------------------------------------------------------------
const dockerReady = (await isDockerAvailable()) && (await isSandboxImageAvailable());

if (!dockerReady) {
  console.warn(
    "[run.integration.test.ts] Skipping — Docker not reachable or qe-sandbox-runner:latest image not built. " +
      "Run `docker build -t qe-sandbox-runner:latest docker/sandbox/` locally to execute these tests for real."
  );
}

describe.skipIf(!dockerReady)("runInSandbox (real Docker)", () => {
  it("runs a normal script to a clean exit and captures its stdout", async () => {
    const result = await runInSandbox('console.log("hello"); console.log(1 + 1);');
    expect(result.timedOut).toBe(false);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("hello");
    expect(result.output).toContain("2");
  }, 15000);

  it("captures a thrown error with a non-zero exit code, without hanging", async () => {
    const result = await runInSandbox("throw new Error('deliberate failure');");
    expect(result.timedOut).toBe(false);
    expect(result.exitCode).not.toBe(0);
    expect(result.output).toContain("deliberate failure");
  }, 15000);

  it("kills a container that runs an infinite loop within the timeout window, instead of hanging forever", async () => {
    const startedAt = Date.now();
    const result = await runInSandbox("while (true) {}", 2000);
    const elapsedMs = Date.now() - startedAt;

    expect(result.timedOut).toBe(true);
    // Confirms the kill actually bounds real wall-clock time — allow some
    // slack for container start/kill overhead, but this must NOT approach
    // the outer test timeout below (which would mean it never got killed).
    expect(elapsedMs).toBeLessThan(8000);
  }, 15000);

  it("blocks real network egress — a request to a real external host never succeeds", async () => {
    const script = `
      const http = require("http");
      const req = http.get("http://example.com", (res) => {
        console.log("UNEXPECTED_SUCCESS status=" + res.statusCode);
      });
      req.on("error", (e) => {
        console.log("NETWORK_BLOCKED:" + e.code);
      });
    `;
    // DNS resolution failure under --network none can take several seconds
    // to surface as an 'error' event (observed ~9s locally) — give this run
    // a generous timeout so we observe the real in-script error rather than
    // our own kill winning the race (either outcome proves the point, but
    // asserting the specific error is a stronger signal).
    const result = await runInSandbox(script, 12000);
    expect(result.output).not.toContain("UNEXPECTED_SUCCESS");
    if (!result.timedOut) {
      expect(result.output).toContain("NETWORK_BLOCKED");
    }
  }, 20000);
});
