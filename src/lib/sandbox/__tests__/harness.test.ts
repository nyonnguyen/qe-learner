import { describe, expect, it } from "vitest";

import { buildHarnessScript, generateHarnessMarker, interpretHarnessOutput } from "../harness";
import type { SandboxRunResult } from "../run";

function fakeSandboxResult(overrides: Partial<SandboxRunResult> = {}): SandboxRunResult {
  return { exitCode: 0, output: "", timedOut: false, truncated: false, ...overrides };
}

describe("generateHarnessMarker", () => {
  it("produces a fresh, unpredictable-looking token every call", () => {
    const a = generateHarnessMarker();
    const b = generateHarnessMarker();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^SBX_RESULT_[0-9a-f]{24}$/);
  });
});

describe("buildHarnessScript", () => {
  it("concatenates the assert prelude, subject impl, and learner code with the marker embedded", () => {
    const script = buildHarnessScript(
      "function subjectUnderTest(x) { return x + 1; }",
      'assert(subjectUnderTest(1) === 2, "should add 1");',
      "SBX_TEST_MARKER"
    );
    expect(script).toContain("function assert(condition, message)");
    expect(script).toContain("function subjectUnderTest(x) { return x + 1; }");
    expect(script).toContain('assert(subjectUnderTest(1) === 2, "should add 1");');
    expect(script).toContain("SBX_TEST_MARKER:PASS");
    expect(script).toContain("SBX_TEST_MARKER:FAIL:");
  });

  it("wraps the learner code in try/catch so a thrown assertion never crashes the whole script", () => {
    const script = buildHarnessScript("", "throw new Error('boom');", "M1");
    expect(script).toContain("try {");
    expect(script).toContain("throw new Error('boom');");
    expect(script).toContain("} catch (__sandboxError) {");
  });
});

describe("interpretHarnessOutput", () => {
  it("reports passed when the exact marker PASS line is present", () => {
    const result = interpretHarnessOutput(fakeSandboxResult({ output: "some noise\nM1:PASS\n" }), "M1");
    expect(result).toEqual({ passed: true, output: "some noise\nM1:PASS\n", timedOut: false });
  });

  it("reports failed with the captured error message when the marker FAIL line is present", () => {
    const result = interpretHarnessOutput(fakeSandboxResult({ output: "M1:FAIL:expected 90 got 91\n" }), "M1");
    expect(result.passed).toBe(false);
    expect(result.output).toBe("expected 90 got 91");
  });

  it("finds the marker line even when the learner's code printed noise around it", () => {
    const result = interpretHarnessOutput(
      fakeSandboxResult({ output: "debug: x=1\ndebug: y=2\nM1:PASS\n" }),
      "M1"
    );
    expect(result.passed).toBe(true);
  });

  it("treats a timed-out run as failed regardless of any output captured", () => {
    const result = interpretHarnessOutput(fakeSandboxResult({ timedOut: true, output: "M1:PASS\n" }), "M1");
    expect(result.passed).toBe(false);
    expect(result.timedOut).toBe(true);
  });

  it("treats output with NO marker line at all as failed, never as a silent pass (infra crash/OOM/syntax error)", () => {
    const result = interpretHarnessOutput(
      fakeSandboxResult({ exitCode: 1, output: "SyntaxError: Unexpected token" }),
      "M1"
    );
    expect(result.passed).toBe(false);
    expect(result.output).toContain("SyntaxError");
  });

  it("does NOT trust a spoofed PASS line printed under a DIFFERENT marker (anti-spoofing contract)", () => {
    // Simulates a learner hard-coding a fake success line for some other
    // marker they might guess/remember from a previous run, or trying to
    // print a generic "SANDBOX_RESULT:PASS"-shaped string — since the real
    // marker is fresh random per grading call, it never matches.
    const result = interpretHarnessOutput(
      fakeSandboxResult({ output: "SBX_RESULT_deadbeef:PASS\n" }),
      "SBX_RESULT_realmarker"
    );
    expect(result.passed).toBe(false);
  });

  it("does not confuse a marker FAIL line for a DIFFERENT run's marker as this run's result", () => {
    const result = interpretHarnessOutput(fakeSandboxResult({ output: "OTHER_MARKER:FAIL:oops\n" }), "M1");
    expect(result.passed).toBe(false);
    // Falls through to the generic "no trusted marker" message, not the
    // other marker's captured error text.
    expect(result.output).toContain("OTHER_MARKER:FAIL:oops");
  });
});
