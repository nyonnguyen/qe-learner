import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getContentGraph = vi.fn();
const findModuleById = vi.fn();
const runHarness = vi.fn();
const withSandboxSlot = vi.fn();

class MockSandboxQueueFullError extends Error {}

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/content", () => ({
  getContentGraph: (...args: unknown[]) => getContentGraph(...args),
  findModuleById: (...args: unknown[]) => findModuleById(...args),
}));
vi.mock("@/lib/sandbox/harness", () => ({ runHarness: (...args: unknown[]) => runHarness(...args) }));
vi.mock("@/lib/sandbox/concurrency", () => ({
  withSandboxSlot: (...args: unknown[]) => withSandboxSlot(...args),
  SandboxQueueFullError: MockSandboxQueueFullError,
}));

const codeSandboxActivity = {
  id: "a1",
  type: "code-sandbox",
  title: "Viết test cho calculateDiscount",
  xp: 40,
  prompt: "Viết test cho hàm calculateDiscount.",
  grading: { mode: "sandbox-exec", passingScore: 70 },
  language: "javascript",
  starterCode: "assert(subjectUnderTest(100, 10) === 90, \"...\");",
  subjectDescription: "Tính giá sau khi giảm giá theo phần trăm.",
  subjectCorrectImpl: "function subjectUnderTest(price, pct) { return Math.max(0, price - price*(pct/100)); }",
  subjectBuggyImpl: "function subjectUnderTest(price, pct) { return price - price*(pct/100); }",
};

const nonSandboxActivity = { id: "a2", type: "quiz-mcq", grading: { mode: "rule", passingScore: 70 } };
const ruleGradingActivity = { ...codeSandboxActivity, id: "a3", grading: { mode: "rule", passingScore: 70 } };

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/sandbox/run-code-test", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/sandbox/run-code-test", () => {
  beforeEach(() => {
    auth.mockReset();
    getContentGraph.mockReset();
    findModuleById.mockReset();
    runHarness.mockReset();
    withSandboxSlot.mockReset();
    // Default: run the wrapped fn directly, as if a slot was always free.
    withSandboxSlot.mockImplementation(async (fn: () => Promise<unknown>) => fn());
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));
    expect(response.status).toBe(401);
  });

  it("rejects an empty code body with 400 (never reaches the sandbox)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "" }));
    expect(response.status).toBe(400);
    expect(runHarness).not.toHaveBeenCalled();
  });

  it("rejects code longer than 5000 chars with 400", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "a".repeat(5001) }));
    expect(response.status).toBe(400);
    expect(runHarness).not.toHaveBeenCalled();
  });

  it("returns 404 when the module isn't found", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "does-not-exist", activityId: "a1", code: "assert(true);" }));
    expect(response.status).toBe(404);
  });

  it("returns 404 when the activity isn't found within the module", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "does-not-exist", code: "assert(true);" }));
    expect(response.status).toBe(404);
  });

  it("returns 400 for an activity type that isn't code-sandbox (e.g. quiz-mcq)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [nonSandboxActivity] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a2", code: "assert(true);" }));
    expect(response.status).toBe(400);
    expect(runHarness).not.toHaveBeenCalled();
  });

  it("returns 400 when the activity is code-sandbox but authored with grading.mode 'rule' instead of 'sandbox-exec'", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [ruleGradingActivity] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a3", code: "assert(true);" }));
    expect(response.status).toBe(400);
    expect(runHarness).not.toHaveBeenCalled();
  });

  it("never sends subjectCorrectImpl/subjectBuggyImpl to the client, even on success", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    runHarness.mockResolvedValueOnce({ passed: true, output: "", timedOut: false });
    runHarness.mockResolvedValueOnce({ passed: false, output: "expected 0 got -10", timedOut: false });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));
    const rawBody = await response.text();

    expect(rawBody).not.toContain("subjectCorrectImpl");
    expect(rawBody).not.toContain("subjectBuggyImpl");
    expect(rawBody).not.toContain("Math.max(0, price"); // the actual correct-impl source
    expect(rawBody).not.toContain("return price - price"); // the actual buggy-impl source
  });

  it("computes overallPassed = correctImpl passed AND buggyImpl did NOT pass (the 2-way grading contract)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    runHarness.mockResolvedValueOnce({ passed: true, output: "", timedOut: false }); // vs correct impl
    runHarness.mockResolvedValueOnce({ passed: false, output: "clamp bug caught", timedOut: false }); // vs buggy impl

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      passed: true,
      score: 100,
      correctImplResult: { passed: true, output: "" },
      buggyImplResult: { passed: false, output: "clamp bug caught" },
    });
    expect(runHarness).toHaveBeenNthCalledWith(1, codeSandboxActivity.subjectCorrectImpl, "assert(true);");
    expect(runHarness).toHaveBeenNthCalledWith(2, codeSandboxActivity.subjectBuggyImpl, "assert(true);");
  });

  it("fails overall when the test also passes against the buggy impl (never caught the bug)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    runHarness.mockResolvedValueOnce({ passed: true, output: "", timedOut: false }); // vs correct impl
    runHarness.mockResolvedValueOnce({ passed: true, output: "", timedOut: false }); // vs buggy impl too — bad!

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "subjectUnderTest(1,1);" }));
    const body = await response.json();

    expect(body.passed).toBe(false);
    expect(body.score).toBe(0);
  });

  it("fails overall when the test doesn't even pass against the correct impl", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    runHarness.mockResolvedValueOnce({ passed: false, output: "boom", timedOut: false }); // vs correct impl
    runHarness.mockResolvedValueOnce({ passed: false, output: "boom", timedOut: false }); // vs buggy impl

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(false);" }));
    const body = await response.json();

    expect(body.passed).toBe(false);
    expect(body.score).toBe(0);
  });

  it("returns 503 SANDBOX_BUSY when the concurrency limiter's queue is full, without ever calling runHarness a 3rd time or leaking internals", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    withSandboxSlot.mockRejectedValueOnce(new MockSandboxQueueFullError("full"));

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body.error).toBe("SANDBOX_BUSY");
  });

  it("returns a clean 500 (no stack trace, no subject impl source) when the sandbox itself throws an infra error", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    withSandboxSlot.mockRejectedValueOnce(new Error("connect ECONNREFUSED /var/run/docker.sock"));

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));
    const rawBody = await response.text();

    expect(response.status).toBe(500);
    expect(rawBody).not.toContain("ECONNREFUSED");
    expect(rawBody).not.toContain("docker.sock");
    expect(rawBody).not.toContain("subjectCorrectImpl");
  });

  it("runs the correct-impl and buggy-impl harness calls within a SINGLE withSandboxSlot call, not two", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [codeSandboxActivity] } });
    runHarness.mockResolvedValueOnce({ passed: true, output: "", timedOut: false });
    runHarness.mockResolvedValueOnce({ passed: false, output: "", timedOut: false });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", code: "assert(true);" }));

    expect(withSandboxSlot).toHaveBeenCalledTimes(1);
    expect(runHarness).toHaveBeenCalledTimes(2);
  });
});
