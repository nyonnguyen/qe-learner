import { beforeEach, describe, expect, it, vi } from "vitest";

const getAiProvider = vi.fn();
const completeJson = vi.fn();

vi.mock("@/lib/ai", () => ({
  getAiProvider: (...args: unknown[]) => getAiProvider(...args),
  completeJson: (...args: unknown[]) => completeJson(...args),
}));

const baseInput = {
  prompt: "Viết test case cho chức năng đăng nhập.",
  fields: ["ID", "Tiêu đề"],
  values: ["TC-01", "Đăng nhập thành công với tài khoản hợp lệ"],
  passingScore: 70,
};

describe("gradeWithRubricAi", () => {
  beforeEach(() => {
    getAiProvider.mockReset();
    completeJson.mockReset();
  });

  it("falls back to the structural grader when no AI provider is configured (NullProvider)", async () => {
    getAiProvider.mockReturnValueOnce({ id: "null" });
    const structuralFallback = vi.fn().mockReturnValue({ score: 100, passed: true, feedback: { correctCount: 2, totalCount: 2 } });

    const { gradeWithRubricAi } = await import("../rubric-ai");
    const result = await gradeWithRubricAi(baseInput, structuralFallback);

    expect(structuralFallback).toHaveBeenCalledOnce();
    expect(completeJson).not.toHaveBeenCalled();
    expect(result.score).toBe(100);
    expect(result.feedback).toMatchObject({ gradingNote: "no-ai-provider-configured" });
  });

  it("calls the AI provider and returns its score/feedback when a real provider is configured", async () => {
    getAiProvider.mockReturnValueOnce({ id: "claude" });
    completeJson.mockResolvedValueOnce({ score: 85, feedback: "Test case rõ ràng, đúng cấu trúc." });
    const structuralFallback = vi.fn();

    const { gradeWithRubricAi } = await import("../rubric-ai");
    const result = await gradeWithRubricAi(baseInput, structuralFallback);

    expect(structuralFallback).not.toHaveBeenCalled();
    expect(result).toEqual({
      score: 85,
      passed: true,
      feedback: { aiFeedback: "Test case rõ ràng, đúng cấu trúc.", gradingNote: "rubric-ai" },
    });
  });

  it("passed=false when the AI score is below passingScore", async () => {
    getAiProvider.mockReturnValueOnce({ id: "claude" });
    completeJson.mockResolvedValueOnce({ score: 40, feedback: "Thiếu bước tái hiện cụ thể." });

    const { gradeWithRubricAi } = await import("../rubric-ai");
    const result = await gradeWithRubricAi(baseInput, vi.fn());

    expect(result.passed).toBe(false);
    expect(result.score).toBe(40);
  });

  it("falls back to the structural grader (without throwing) when the AI call fails even after retry", async () => {
    getAiProvider.mockReturnValueOnce({ id: "claude" });
    completeJson.mockRejectedValueOnce(new Error("model did not return valid JSON after retry"));
    const structuralFallback = vi.fn().mockReturnValue({ score: 50, passed: false, feedback: { correctCount: 1, totalCount: 2 } });

    const { gradeWithRubricAi } = await import("../rubric-ai");
    const result = await gradeWithRubricAi(baseInput, structuralFallback);

    expect(structuralFallback).toHaveBeenCalledOnce();
    expect(result.score).toBe(50);
    expect(result.feedback).toMatchObject({ gradingNote: "rubric-ai-call-failed-fell-back-to-structural" });
  });

  it("includes rubric criteria in the prompt when authored, or a generic fallback instruction when not", async () => {
    getAiProvider.mockReturnValueOnce({ id: "claude" });
    completeJson.mockResolvedValueOnce({ score: 90, feedback: "Tốt." });

    const { gradeWithRubricAi } = await import("../rubric-ai");
    await gradeWithRubricAi(
      { ...baseInput, rubric: [{ criterion: "Đúng cấu trúc ID/Tiêu đề/Bước/Kết quả", weight: 0.5 }] },
      vi.fn()
    );

    const [, request] = completeJson.mock.calls.at(-1)!;
    expect(request.messages[0].content).toContain("Đúng cấu trúc ID/Tiêu đề/Bước/Kết quả");
  });
});
