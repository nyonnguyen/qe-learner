import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const getAiUsageStateForUser = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/ai/usage-state", () => ({
  getAiUsageStateForUser: (...args: unknown[]) => getAiUsageStateForUser(...args),
}));

describe("GET /api/ai-usage/state", () => {
  beforeEach(() => {
    auth.mockReset();
    getAiUsageStateForUser.mockReset();
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { GET } = await import("../route");
    const response = await GET();
    expect(response.status).toBe(401);
    expect(getAiUsageStateForUser).not.toHaveBeenCalled();
  });

  it("returns the current user's usage state", async () => {
    auth.mockResolvedValueOnce({ user: { id: "u1" } });
    getAiUsageStateForUser.mockResolvedValueOnce({ hasByok: false, usedCount: 4, quota: 20 });

    const { GET } = await import("../route");
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ hasByok: false, usedCount: 4, quota: 20 });
    expect(getAiUsageStateForUser).toHaveBeenCalledWith("u1");
  });
});
