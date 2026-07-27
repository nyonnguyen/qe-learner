import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getContentGraph = vi.fn();
const getDlcGraph = vi.fn();
const findModuleById = vi.fn();
const gradeWithRubricAi = vi.fn();
const resolveAiProviderForUser = vi.fn();
const incrementAiUsage = vi.fn();

class MockAiQuotaExceededError extends Error {}

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/content", () => ({
  getContentGraph: (...args: unknown[]) => getContentGraph(...args),
  getDlcGraph: (...args: unknown[]) => getDlcGraph(...args),
  findModuleById: (...args: unknown[]) => findModuleById(...args),
}));
vi.mock("@/lib/grading/rubric-ai", () => ({ gradeWithRubricAi: (...args: unknown[]) => gradeWithRubricAi(...args) }));
vi.mock("@/lib/grading/testcase-writer", () => ({ gradeTestcaseWriter: vi.fn() }));
vi.mock("@/lib/grading/bug-report", () => ({ gradeBugReport: vi.fn() }));
vi.mock("@/lib/grading/prompt-writer", () => ({ gradePromptWriter: vi.fn() }));
vi.mock("@/lib/ai/user-provider", () => ({
  resolveAiProviderForUser: (...args: unknown[]) => resolveAiProviderForUser(...args),
  incrementAiUsage: (...args: unknown[]) => incrementAiUsage(...args),
  AiQuotaExceededError: MockAiQuotaExceededError,
}));

const rubricAiActivity = {
  id: "a1",
  type: "testcase-writer",
  title: "Write a test case",
  xp: 30,
  prompt: "Viết test case cho đăng nhập.",
  grading: { mode: "rubric-ai", passingScore: 70, rubric: [{ criterion: "Đúng cấu trúc", weight: 1 }] },
  template: ["ID", "Tiêu đề"],
};

const ruleActivity = { ...rubricAiActivity, grading: { mode: "rule", passingScore: 70 } };

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/grade/rubric-ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/grade/rubric-ai", () => {
  beforeEach(() => {
    auth.mockReset();
    getContentGraph.mockReset();
    getDlcGraph.mockReset();
    findModuleById.mockReset();
    gradeWithRubricAi.mockReset();
    resolveAiProviderForUser.mockReset();
    incrementAiUsage.mockReset();
    // Default: BYOK-shaped resolution (usedSharedKey: false) so most tests
    // (not specifically about quota) don't need to think about it.
    resolveAiProviderForUser.mockResolvedValue({ provider: { id: "claude" }, usedSharedKey: false });
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: [] }));
    expect(response.status).toBe(401);
  });

  it("returns 404 when the module isn't found", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "does-not-exist", activityId: "a1", values: [] }));
    expect(response.status).toBe(404);
  });

  it("returns 404 when the activity isn't found within the module", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "does-not-exist", values: [] }));
    expect(response.status).toBe(404);
  });

  it("returns 400 for an activity type that isn't rubric-AI gradable (e.g. quiz-mcq)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [{ id: "a1", type: "quiz-mcq" }] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: [] }));
    expect(response.status).toBe(400);
  });

  it("returns 400 when the activity is authored with grading.mode 'rule' instead of 'rubric-ai'", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [ruleActivity] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["x", "y"] }));
    expect(response.status).toBe(400);
    expect(gradeWithRubricAi).not.toHaveBeenCalled();
  });

  it("grades a valid rubric-ai testcase-writer activity and returns the result", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 85, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ score: 85, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });
    expect(gradeWithRubricAi).toHaveBeenCalledWith(
      expect.objectContaining({ fields: ["ID", "Tiêu đề"], values: ["TC-01", "Đăng nhập"] }),
      { id: "claude" },
      expect.any(Function)
    );
  });

  it("falls back to the DLC graph when the module isn't found in the main content graph (docs/DESIGN.md §46/§57 DLC testcase-writer/bug-report activities)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    // First call (main planets) misses, second call (DLC graph) hits.
    findModuleById.mockReturnValueOnce(null).mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 85, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "dlc4-ddi-1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(response.status).toBe(200);
    expect(findModuleById).toHaveBeenCalledTimes(2);
    expect(findModuleById).toHaveBeenNthCalledWith(1, getContentGraph.mock.results[0]?.value, "dlc4-ddi-1");
    expect(findModuleById).toHaveBeenNthCalledWith(2, getDlcGraph.mock.results[0]?.value, "dlc4-ddi-1");
  });

  it("grades a valid rubric-ai prompt-writer activity too", async () => {
    const promptWriterActivity = {
      id: "a2",
      type: "prompt-writer",
      title: "Write a prompt",
      xp: 30,
      prompt: "Soạn prompt theo 5-part anatomy.",
      grading: { mode: "rubric-ai", passingScore: 70, rubric: [{ criterion: "Đủ 5 phần", weight: 1 }] },
      template: ["Role", "Context", "Task", "Format", "Constraints"],
    };
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [promptWriterActivity] } });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 90, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });

    const { POST } = await import("../route");
    const response = await POST(
      makeRequest({ moduleId: "m1", activityId: "a2", values: ["QA lead", "spec", "task", "table", "constraints"] })
    );

    expect(response.status).toBe(200);
    expect(gradeWithRubricAi).toHaveBeenCalledWith(
      expect.objectContaining({ fields: ["Role", "Context", "Task", "Format", "Constraints"] }),
      { id: "claude" },
      expect.any(Function)
    );
  });

  it("returns 403 with AI_QUOTA_EXCEEDED and never calls gradeWithRubricAi when the shared-key quota is exhausted", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    resolveAiProviderForUser.mockReset();
    resolveAiProviderForUser.mockRejectedValueOnce(new MockAiQuotaExceededError());

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe("AI_QUOTA_EXCEEDED");
    expect(gradeWithRubricAi).not.toHaveBeenCalled();
  });

  it("increments AiUsage when the shared key was used and the AI call actually succeeded (gradingNote 'rubric-ai')", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    resolveAiProviderForUser.mockReset();
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude" }, usedSharedKey: true });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 85, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(incrementAiUsage).toHaveBeenCalledWith("u1");
  });

  it("does NOT increment AiUsage when BYOK was used (usedSharedKey=false), even on a real AI success", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    resolveAiProviderForUser.mockReset();
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude" }, usedSharedKey: false });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 85, passed: true, feedback: { aiFeedback: "Tốt", gradingNote: "rubric-ai" } });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(incrementAiUsage).not.toHaveBeenCalled();
  });

  it("does NOT increment AiUsage when the AI call fell back to structural grading (error path), even with shared key", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    resolveAiProviderForUser.mockReset();
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude" }, usedSharedKey: true });
    gradeWithRubricAi.mockResolvedValueOnce({
      score: 50,
      passed: false,
      feedback: { gradingNote: "rubric-ai-call-failed-fell-back-to-structural" },
    });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(incrementAiUsage).not.toHaveBeenCalled();
  });

  it("does NOT increment AiUsage when no shared key is configured at all (NullProvider), even flagged usedSharedKey=true", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [rubricAiActivity] } });
    resolveAiProviderForUser.mockReset();
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "null" }, usedSharedKey: true });
    gradeWithRubricAi.mockResolvedValueOnce({ score: 60, passed: false, feedback: { gradingNote: "no-ai-provider-configured" } });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", values: ["TC-01", "Đăng nhập"] }));

    expect(incrementAiUsage).not.toHaveBeenCalled();
  });
});
