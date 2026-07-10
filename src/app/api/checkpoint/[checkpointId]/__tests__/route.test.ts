import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getCheckpointQuiz = vi.fn();
const checkpointResultUpsert = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/content", () => ({ getCheckpointQuiz: (...args: unknown[]) => getCheckpointQuiz(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    checkpointResult: { upsert: (...args: unknown[]) => checkpointResultUpsert(...args) },
  },
}));

const quiz = {
  id: "cp-1",
  title: "[fixture] Checkpoint",
  passingScore: 70,
  questions: [
    {
      id: "q1",
      text: "Q1",
      options: [
        { id: "q1-correct", text: "Right", correct: true },
        { id: "q1-wrong", text: "Wrong", correct: false },
      ],
    },
  ],
};

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/checkpoint/cp-1", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeParams(checkpointId: string) {
  return { params: Promise.resolve({ checkpointId }) };
}

describe("POST /api/checkpoint/[checkpointId]", () => {
  beforeEach(() => {
    auth.mockReset();
    getCheckpointQuiz.mockReset();
    checkpointResultUpsert.mockReset();
  });

  it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
    auth.mockResolvedValueOnce(null);

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: {} }), makeParams("cp-1"));

    expect(response.status).toBe(401);
    expect(checkpointResultUpsert).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown checkpointId and never touches the DB", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    getCheckpointQuiz.mockReturnValueOnce(null);

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: {} }), makeParams("does-not-exist"));

    expect(response.status).toBe(404);
    expect(checkpointResultUpsert).not.toHaveBeenCalled();
  });

  it("rejects a malformed body with 400 and never touches the DB", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    getCheckpointQuiz.mockReturnValueOnce(quiz);

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: "not-an-object" }), makeParams("cp-1"));

    expect(response.status).toBe(400);
    expect(checkpointResultUpsert).not.toHaveBeenCalled();
  });

  it("grades server-side, upserts CheckpointResult, and returns the result on a passing submission", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    getCheckpointQuiz.mockReturnValueOnce(quiz);
    checkpointResultUpsert.mockResolvedValueOnce({});

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: { q1: "q1-correct" } }), makeParams("cp-1"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ checkpointId: "cp-1", score: 100, passed: true, correctCount: 1, totalCount: 1 });
    expect(checkpointResultUpsert).toHaveBeenCalledWith({
      where: { userId_checkpointId: { userId: "user-1", checkpointId: "cp-1" } },
      create: { userId: "user-1", checkpointId: "cp-1", passed: true, score: 100 },
      update: { passed: true, score: 100 },
    });
  });

  it("upserts a failing result too (doesn't just skip the write on fail)", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    getCheckpointQuiz.mockReturnValueOnce(quiz);
    checkpointResultUpsert.mockResolvedValueOnce({});

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: { q1: "q1-wrong" } }), makeParams("cp-1"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.passed).toBe(false);
    expect(checkpointResultUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: expect.objectContaining({ passed: false, score: 0 }) })
    );
  });

  it("does not throw and grades an unanswered question as wrong when selectedOptionIds is trivially empty", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    getCheckpointQuiz.mockReturnValueOnce(quiz);
    checkpointResultUpsert.mockResolvedValueOnce({});

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ selectedOptionIds: {} }), makeParams("cp-1"));

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.score).toBe(0);
  });
});
