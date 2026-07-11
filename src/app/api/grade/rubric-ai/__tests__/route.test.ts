import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getContentGraph = vi.fn();
const findModuleById = vi.fn();
const gradeWithRubricAi = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/content", () => ({
  getContentGraph: (...args: unknown[]) => getContentGraph(...args),
  findModuleById: (...args: unknown[]) => findModuleById(...args),
}));
vi.mock("@/lib/grading/rubric-ai", () => ({ gradeWithRubricAi: (...args: unknown[]) => gradeWithRubricAi(...args) }));
vi.mock("@/lib/grading/testcase-writer", () => ({ gradeTestcaseWriter: vi.fn() }));
vi.mock("@/lib/grading/bug-report", () => ({ gradeBugReport: vi.fn() }));
vi.mock("@/lib/grading/prompt-writer", () => ({ gradePromptWriter: vi.fn() }));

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
    findModuleById.mockReset();
    gradeWithRubricAi.mockReset();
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
      expect.any(Function)
    );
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
      expect.any(Function)
    );
  });
});
