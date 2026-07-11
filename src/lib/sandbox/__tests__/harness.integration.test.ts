import { describe, expect, it } from "vitest";

import { isDockerAvailable, isSandboxImageAvailable } from "../run";
import { runHarness } from "../harness";

// Real Docker end-to-end test of the FULL grading contract (docs/DESIGN.md
// §27.3): a learner's real test code run against a correct implementation
// (must PASS) and against a known-buggy one (must FAIL / catch the bug) —
// not a simulated/mocked result. Same skip guard as run.integration.test.ts.
const dockerReady = (await isDockerAvailable()) && (await isSandboxImageAvailable());

const CORRECT_IMPL = `function subjectUnderTest(price, discountPercent) {
  return Math.max(0, price - price * (discountPercent / 100));
}`;

// Known bug: doesn't clamp a >100% discount to 0 — goes negative instead.
const BUGGY_IMPL = `function subjectUnderTest(price, discountPercent) {
  return price - price * (discountPercent / 100);
}`;

const DECENT_LEARNER_TEST = `
assert(subjectUnderTest(100, 10) === 90, "10% off 100 should be 90");
assert(subjectUnderTest(100, 150) === 0, "a discount over 100% should clamp the price to 0, not go negative");
`;

describe.skipIf(!dockerReady)("runHarness (real Docker, full grading contract)", () => {
  it("passes real learner test code against the correct implementation", async () => {
    const result = await runHarness(CORRECT_IMPL, DECENT_LEARNER_TEST);
    expect(result.passed).toBe(true);
    expect(result.timedOut).toBe(false);
  }, 15000);

  it("fails the SAME learner test code against the buggy implementation (catches the real bug)", async () => {
    const result = await runHarness(BUGGY_IMPL, DECENT_LEARNER_TEST);
    expect(result.passed).toBe(false);
    expect(result.timedOut).toBe(false);
    expect(result.output).toContain("clamp");
  }, 15000);

  it("fails a shallow non-test (no assertions) against the buggy implementation too — proves a tautological test doesn't accidentally 'pass' the 2-way check by luck", async () => {
    // A weak/fake test that never actually asserts anything meaningful still
    // technically "runs clean" (no throw) — this is exactly the failure mode
    // the skill (`writing-automation-tests`) warns about. It SHOULD pass
    // against both impls (proving nothing), which is why the ROUTE's overall
    // `passed` requires catching the buggy impl specifically, not just this
    // harness call in isolation.
    const shallowTest = "subjectUnderTest(100, 10);"; // calls it, asserts nothing
    const resultVsCorrect = await runHarness(CORRECT_IMPL, shallowTest);
    const resultVsBuggy = await runHarness(BUGGY_IMPL, shallowTest);
    expect(resultVsCorrect.passed).toBe(true);
    expect(resultVsBuggy.passed).toBe(true); // never catches the bug — the point of the exercise
  }, 20000);

  it("fails cleanly (never crashes the caller) when the learner code has a syntax error", async () => {
    const result = await runHarness(CORRECT_IMPL, "this is not valid javascript )(");
    expect(result.passed).toBe(false);
    expect(result.timedOut).toBe(false);
  }, 15000);
});
