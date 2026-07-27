import { beforeEach, describe, expect, it, vi } from "vitest";

// Mock auth + prisma so this exercises real route-handler wiring (auth gate,
// unlock-state computation against the real fixture content graph) without a
// real DB. Mirrors the mocking style already used in
// src/lib/auth/__tests__/dev-login.test.ts.
const auth = vi.fn();
const findUniqueOrThrow = vi.fn();
const moduleProgressFindMany = vi.fn();
const userBadgeFindMany = vi.fn();
const checkpointResultFindMany = vi.fn();
const activityRunGroupBy = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUniqueOrThrow: (...args: unknown[]) => findUniqueOrThrow(...args) },
    moduleProgress: { findMany: (...args: unknown[]) => moduleProgressFindMany(...args) },
    userBadge: { findMany: (...args: unknown[]) => userBadgeFindMany(...args) },
    checkpointResult: { findMany: (...args: unknown[]) => checkpointResultFindMany(...args) },
    activityRun: { groupBy: (...args: unknown[]) => activityRunGroupBy(...args) },
  },
}));

describe("GET /api/progress/state", () => {
  beforeEach(() => {
    auth.mockReset();
    findUniqueOrThrow.mockReset();
    moduleProgressFindMany.mockReset();
    userBadgeFindMany.mockReset();
    checkpointResultFindMany.mockReset();
    activityRunGroupBy.mockReset();
    activityRunGroupBy.mockResolvedValue([]);
  });

  it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
    auth.mockResolvedValueOnce(null);

    const { GET } = await import("../state/route");
    const response = await GET();

    expect(response.status).toBe(401);
    expect(findUniqueOrThrow).not.toHaveBeenCalled();
  });

  it("returns computed unlock state, xp, badges and checkpoints for a fresh signed-in user", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    findUniqueOrThrow.mockResolvedValueOnce({ id: "user-1", xp: 0, track: "A" });
    moduleProgressFindMany.mockResolvedValueOnce([]);
    userBadgeFindMany.mockResolvedValueOnce([]);
    checkpointResultFindMany.mockResolvedValueOnce([]);

    const { GET } = await import("../state/route");
    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.xp).toBe(0);
    expect(body.badges).toEqual([]);
    // First module of the first level of the first (non-coming-soon) planet
    // in the fixture graph should be AVAILABLE with zero progress.
    expect(body.moduleStatus["fxa-1-1"]).toBe("AVAILABLE");
    expect(body.moduleStatus["fxa-1-2"]).toBe("LOCKED");
    // No attempts yet -> no moduleScore entries at all (docs/DESIGN.md §52.4).
    expect(body.moduleScore).toEqual({});
  });

  it("returns moduleScore as the average of each activity's BEST score, grouped by moduleId", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    findUniqueOrThrow.mockResolvedValueOnce({ id: "user-1", xp: 0, track: "A" });
    moduleProgressFindMany.mockResolvedValueOnce([]);
    userBadgeFindMany.mockResolvedValueOnce([]);
    checkpointResultFindMany.mockResolvedValueOnce([]);
    activityRunGroupBy.mockResolvedValueOnce([
      { moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", _max: { score: 80 } },
      { moduleId: "fxa-1-1", activityId: "fxa-1-1-q2", _max: { score: 100 } },
      { moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", _max: { score: 50 } },
    ]);

    const { GET } = await import("../state/route");
    const response = await GET();
    const body = await response.json();

    expect(body.moduleScore).toEqual({ "fxa-1-1": 90, "fxa-1-2": 50 });
    expect(activityRunGroupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ["moduleId", "activityId"], where: { userId: "user-1" } })
    );
  });
});
