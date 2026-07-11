import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUnique = vi.fn();
const aiUsageFindUnique = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => userFindUnique(...args) },
    aiUsage: { findUnique: (...args: unknown[]) => aiUsageFindUnique(...args) },
  },
}));

describe("getAiUsageStateForUser", () => {
  beforeEach(() => {
    userFindUnique.mockReset();
    aiUsageFindUnique.mockReset();
  });

  it("returns hasByok=true and zeroed usage when the user has a BYOK key but no AiUsage row yet", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: "packed" });
    aiUsageFindUnique.mockResolvedValueOnce(null);

    const { getAiUsageStateForUser } = await import("../usage-state");
    const result = await getAiUsageStateForUser("user-1");

    expect(result).toEqual({ hasByok: true, usedCount: 0, quota: 0 });
  });

  it("returns hasByok=false and the real usedCount/quota when the user is on the shared key", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: null });
    aiUsageFindUnique.mockResolvedValueOnce({ usedCount: 7, quota: 20 });

    const { getAiUsageStateForUser } = await import("../usage-state");
    const result = await getAiUsageStateForUser("user-1");

    expect(result).toEqual({ hasByok: false, usedCount: 7, quota: 20 });
  });

  it("returns zeroed usage when the user has never called AI at all (no AiUsage row, no BYOK)", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: null });
    aiUsageFindUnique.mockResolvedValueOnce(null);

    const { getAiUsageStateForUser } = await import("../usage-state");
    const result = await getAiUsageStateForUser("user-1");

    expect(result).toEqual({ hasByok: false, usedCount: 0, quota: 0 });
  });
});
