import crypto from "node:crypto";

import { runInSandbox, DEFAULT_SANDBOX_TIMEOUT_MS, type SandboxRunResult } from "./run";

// ---------------------------------------------------------------------------
// `code-sandbox` grading harness (docs/DESIGN.md §27.3/§27.4) — builds the
// combined script fed into `runInSandbox()` and interprets what comes back.
//
// HARNESS/CONTENT CONTRACT (read this before authoring or grading any
// `code-sandbox` activity — module-2.3.1's `starterCode`/`subjectCorrectImpl`/
// `subjectBuggyImpl` MUST follow it exactly):
//
// 1. `assert(condition, message)` is the ONLY assertion primitive available
//    inside the sandbox (there is no Jest/Vitest/Chai — the sandbox image is
//    bare `node:22-alpine`). It throws `new Error(message)` when `condition`
//    is falsy, and does nothing otherwise. Learner code calls it directly,
//    e.g. `assert(subjectUnderTest(100, 10) === 90, "10% off 100 should be 90");`.
//
// 2. `subjectUnderTest` is a function injected by the harness BEFORE the
//    learner's code runs. `subjectCorrectImpl`/`subjectBuggyImpl` (content,
//    server-only) must each be a complete JS snippet that defines a function
//    LITERALLY NAMED `subjectUnderTest` (e.g.
//    `function subjectUnderTest(price, discountPercent) { ... }`) — the
//    harness concatenates it verbatim ahead of the learner's code in the same
//    module scope, so any other name would leave `subjectUnderTest`
//    undefined for the learner's calls.
//
// 3. Learner code (the activity's `starterCode`, edited by the learner) is a
//    plain top-level script — no wrapper function, no `describe`/`it`. It is
//    expected to call `assert(...)` one or more times against
//    `subjectUnderTest`. It must NOT redeclare `subjectUnderTest` or
//    `assert`.
//
// 4. Result contract: the harness wraps the learner's code in a try/catch and
//    prints exactly one recognizable line to stdout — `<marker>:PASS` on
//    success (no throw), or `<marker>:FAIL:<error message>` on failure — as
//    the LAST thing the script does. `<marker>` is a fresh random token
//    generated PER GRADING CALL (`generateHarnessMarker()`), embedded only in
//    the server-assembled script the learner never sees ahead of time. This
//    is a deliberate anti-spoofing measure: without knowing the token in
//    advance, learner code cannot fake a "PASS" line by e.g.
//    `console.log("...PASS"); process.exit(0);` before its own assertions
//    ever run — `interpretHarnessOutput()` only trusts a line that matches
//    the token generated for THAT run, and treats ANY other outcome
//    (infra-level crash, OOM-kill, fork-bomb PID-limit kill, timeout, syntax
//    error, or a learner script that exits before the harness's own trailing
//    print executes) as a FAIL, never a silent PASS.
// ---------------------------------------------------------------------------

export const ASSERT_PRELUDE = `function assert(condition, message) {
  if (!condition) {
    throw new Error(message || "Assertion failed");
  }
}`;

/** Fresh, unguessable-ahead-of-time marker for one grading call. */
export function generateHarnessMarker(): string {
  return `SBX_RESULT_${crypto.randomBytes(12).toString("hex")}`;
}

/**
 * Pure — builds the exact script sent to `runInSandbox()`. Kept separate
 * from `runHarness()` (which actually talks to Docker) so it's trivially
 * unit-testable without Docker.
 */
export function buildHarnessScript(subjectImpl: string, learnerCode: string, marker: string): string {
  const passLine = JSON.stringify(`${marker}:PASS`);
  const failPrefix = JSON.stringify(`${marker}:FAIL:`);
  return [
    ASSERT_PRELUDE,
    "",
    "// --- subject implementation (server-only content, injected by the harness) ---",
    subjectImpl,
    "",
    "// --- learner test code ---",
    "try {",
    learnerCode,
    `  console.log(${passLine});`,
    "} catch (__sandboxError) {",
    "  var __sandboxMsg = __sandboxError && __sandboxError.message ? String(__sandboxError.message) : String(__sandboxError);",
    `  console.log(${failPrefix} + __sandboxMsg);`,
    "}",
  ].join("\n");
}

export interface HarnessGradeResult {
  passed: boolean;
  output: string;
  timedOut: boolean;
}

/**
 * Pure — interprets a raw `SandboxRunResult` against the marker used to
 * build the script that produced it. Searches for the marker line from the
 * END of the output backwards, so any extraneous `console.log` noise the
 * learner's code printed before/around it doesn't confuse the result — but
 * critically, only a line matching THIS run's exact (random) marker counts,
 * so a learner cannot pre-bake a fake success line into their code (see the
 * contract comment above `ASSERT_PRELUDE`).
 */
export function interpretHarnessOutput(sandboxResult: SandboxRunResult, marker: string): HarnessGradeResult {
  if (sandboxResult.timedOut) {
    return {
      passed: false,
      output: "Hết thời gian chạy (timeout) — có thể do vòng lặp vô hạn hoặc code chạy quá lâu.",
      timedOut: true,
    };
  }

  const passLine = `${marker}:PASS`;
  const failPrefix = `${marker}:FAIL:`;
  const lines = sandboxResult.output.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (line === passLine) {
      return { passed: true, output: sandboxResult.output, timedOut: false };
    }
    if (line.startsWith(failPrefix)) {
      return { passed: false, output: line.slice(failPrefix.length), timedOut: false };
    }
  }

  // No trusted marker line at all — an infra-level failure (crash, OOM-kill,
  // fork-bomb PID-limit kill, syntax error before anything could run, or
  // learner code that terminated the process before the harness's own
  // trailing print executed). Never treat this as a pass.
  return {
    passed: false,
    output: sandboxResult.output.trim().length > 0 ? sandboxResult.output : "Sandbox không trả kết quả hợp lệ.",
    timedOut: false,
  };
}

/**
 * Orchestrates one full grading run: build the script (with a fresh marker),
 * run it in the sandbox, interpret the result. This is the function
 * `POST /api/sandbox/run-code-test` calls twice (once per subject impl) —
 * NOT Docker-mockable in a meaningful way, so its own tests require a real
 * Docker daemon (guarded, see `__tests__/run.integration.test.ts`).
 */
export async function runHarness(
  subjectImpl: string,
  learnerCode: string,
  timeoutMs: number = DEFAULT_SANDBOX_TIMEOUT_MS
): Promise<HarnessGradeResult> {
  const marker = generateHarnessMarker();
  const script = buildHarnessScript(subjectImpl, learnerCode, marker);
  const sandboxResult = await runInSandbox(script, timeoutMs);
  return interpretHarnessOutput(sandboxResult, marker);
}
