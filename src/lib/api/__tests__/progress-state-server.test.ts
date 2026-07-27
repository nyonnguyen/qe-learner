import { beforeEach, describe, expect, it, vi } from "vitest";

// Mirrors the mocking style of `src/app/api/progress/__tests__/state.test.ts`
// — `GET /api/progress/state` now just delegates to `getProgressStateForUser`
// (docs/DESIGN.md §55.3), this exercises the extracted computation directly
// (real fixture content graph, per `vitest.setup.ts`'s `CONTENT_SOURCE=fixture`
// seam) so `map`/`planet` `page.tsx` calling it server-side is covered too.
const findUniqueOrThrow = vi.fn();
const moduleProgressFindMany = vi.fn();
const userBadgeFindMany = vi.fn();
const checkpointResultFindMany = vi.fn();
const activityRunGroupBy = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUniqueOrThrow: (...args: unknown[]) => findUniqueOrThrow(...args) },
    moduleProgress: { findMany: (...args: unknown[]) => moduleProgressFindMany(...args) },
    userBadge: { findMany: (...args: unknown[]) => userBadgeFindMany(...args) },
    checkpointResult: { findMany: (...args: unknown[]) => checkpointResultFindMany(...args) },
    activityRun: { groupBy: (...args: unknown[]) => activityRunGroupBy(...args) },
  },
}));

describe("getProgressStateForUser", () => {
  beforeEach(() => {
    findUniqueOrThrow.mockReset();
    moduleProgressFindMany.mockReset();
    userBadgeFindMany.mockReset();
    checkpointResultFindMany.mockReset();
    activityRunGroupBy.mockReset();
    activityRunGroupBy.mockResolvedValue([]);
  });

  it("returns computed unlock state, xp, badges and checkpoints for a fresh user", async () => {
    findUniqueOrThrow.mockResolvedValueOnce({ id: "user-1", xp: 0, track: "A" });
    moduleProgressFindMany.mockResolvedValueOnce([]);
    userBadgeFindMany.mockResolvedValueOnce([]);
    checkpointResultFindMany.mockResolvedValueOnce([]);

    const { getProgressStateForUser } = await import("../progress-state-server");
    const state = await getProgressStateForUser("user-1");

    expect(state.xp).toBe(0);
    expect(state.track).toBe("A");
    expect(state.badges).toEqual([]);
    // Same fixture content graph GET /api/progress/state's test asserts on.
    expect(state.moduleStatus["fxa-1-1"]).toBe("AVAILABLE");
    expect(state.moduleStatus["fxa-1-2"]).toBe("LOCKED");
    expect(state.moduleScore).toEqual({});
    expect(findUniqueOrThrow).toHaveBeenCalledWith({ where: { id: "user-1" } });
  });

  it("returns moduleScore as the average of each activity's BEST score, grouped by moduleId", async () => {
    findUniqueOrThrow.mockResolvedValueOnce({ id: "user-1", xp: 0, track: "A" });
    moduleProgressFindMany.mockResolvedValueOnce([]);
    userBadgeFindMany.mockResolvedValueOnce([]);
    checkpointResultFindMany.mockResolvedValueOnce([]);
    activityRunGroupBy.mockResolvedValueOnce([
      { moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", _max: { score: 80 } },
      { moduleId: "fxa-1-1", activityId: "fxa-1-1-q2", _max: { score: 100 } },
      { moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", _max: { score: 50 } },
    ]);

    const { getProgressStateForUser } = await import("../progress-state-server");
    const state = await getProgressStateForUser("user-1");

    expect(state.moduleScore).toEqual({ "fxa-1-1": 90, "fxa-1-2": 50 });
  });
});
