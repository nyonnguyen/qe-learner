import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getContentGraph = vi.fn();
const findModuleById = vi.fn();
const resolveAiProviderForUser = vi.fn();
const incrementAiUsage = vi.fn();

class MockAiQuotaExceededError extends Error {}

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/content", () => ({
  getContentGraph: (...args: unknown[]) => getContentGraph(...args),
  findModuleById: (...args: unknown[]) => findModuleById(...args),
}));
vi.mock("@/lib/ai/user-provider", () => ({
  resolveAiProviderForUser: (...args: unknown[]) => resolveAiProviderForUser(...args),
  incrementAiUsage: (...args: unknown[]) => incrementAiUsage(...args),
  AiQuotaExceededError: MockAiQuotaExceededError,
}));

const roleplayActivity = {
  id: "a1",
  type: "roleplay-ai",
  persona: "Dev bận rộn, hơi cộc",
  scenario: "Bạn vừa báo 1 bug cho dev.",
  goals: ["Trình bày rõ bước tái hiện"],
};

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/roleplay/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/roleplay/chat", () => {
  beforeEach(() => {
    auth.mockReset();
    getContentGraph.mockReset();
    findModuleById.mockReset();
    resolveAiProviderForUser.mockReset();
    incrementAiUsage.mockReset();
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "hi" }));
    expect(response.status).toBe(401);
  });

  it("returns 404 when the activity isn't found", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "does-not-exist", history: [], message: "hi" }));
    expect(response.status).toBe(404);
  });

  it("returns 400 for an activity type that isn't roleplay-ai", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [{ id: "a1", type: "quiz-mcq" }] } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "hi" }));
    expect(response.status).toBe(400);
  });

  it("builds the system prompt from the SERVER-side activity content (not from the client body) and returns the reply", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [roleplayActivity] } });
    const completeText = vi.fn().mockResolvedValueOnce("Ừ nói nhanh đi, tôi đang bận.");
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude", completeText }, usedSharedKey: false });

    const { POST } = await import("../route");
    const response = await POST(
      makeRequest({ moduleId: "m1", activityId: "a1", history: [{ role: "user", content: "Chào anh" }], message: "Em phát hiện 1 bug" })
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ reply: "Ừ nói nhanh đi, tôi đang bận." });

    const [request] = completeText.mock.calls[0];
    expect(request.system).toContain("Dev bận rộn, hơi cộc");
    expect(request.system).toContain("Trình bày rõ bước tái hiện");
    expect(request.messages).toEqual([
      { role: "user", content: "Chào anh" },
      { role: "user", content: "Em phát hiện 1 bug" },
    ]);
  });

  it("still returns 200 with the NullProvider's offline marker when no AI provider is configured (app must keep working)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [roleplayActivity] } });
    resolveAiProviderForUser.mockResolvedValueOnce({
      provider: { id: "null", completeText: vi.fn().mockResolvedValueOnce("[AI mentor offline...]") },
      usedSharedKey: true,
    });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "Chào anh" }));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.reply).toContain("offline");
    expect(incrementAiUsage).not.toHaveBeenCalled();
  });

  it("returns 403 with AI_QUOTA_EXCEEDED and never calls the AI when the shared-key quota is exhausted", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [roleplayActivity] } });
    resolveAiProviderForUser.mockRejectedValueOnce(new MockAiQuotaExceededError());

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "Chào anh" }));

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe("AI_QUOTA_EXCEEDED");
    expect(incrementAiUsage).not.toHaveBeenCalled();
  });

  it("increments AiUsage after a successful shared-key AI reply", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [roleplayActivity] } });
    const completeText = vi.fn().mockResolvedValueOnce("Ừ nói tiếp đi.");
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude", completeText }, usedSharedKey: true });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "Chào anh" }));

    expect(incrementAiUsage).toHaveBeenCalledWith("u1");
  });

  it("does NOT increment AiUsage on a BYOK reply (usedSharedKey=false)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    findModuleById.mockReturnValueOnce({ module: { activities: [roleplayActivity] } });
    const completeText = vi.fn().mockResolvedValueOnce("Ừ nói tiếp đi.");
    resolveAiProviderForUser.mockResolvedValueOnce({ provider: { id: "claude", completeText }, usedSharedKey: false });

    const { POST } = await import("../route");
    await POST(makeRequest({ moduleId: "m1", activityId: "a1", history: [], message: "Chào anh" }));

    expect(incrementAiUsage).not.toHaveBeenCalled();
  });
});
