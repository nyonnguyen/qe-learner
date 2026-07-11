import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUnique = vi.fn();
const aiUsageUpsert = vi.fn();
const aiUsageUpdate = vi.fn();
const decrypt = vi.fn();
const getAiProvider = vi.fn();

vi.mock("@/lib/db", () => ({
  prisma: {
    user: { findUnique: (...args: unknown[]) => userFindUnique(...args) },
    aiUsage: {
      upsert: (...args: unknown[]) => aiUsageUpsert(...args),
      update: (...args: unknown[]) => aiUsageUpdate(...args),
    },
  },
}));
vi.mock("@/lib/crypto/secret-box", () => ({ decrypt: (...args: unknown[]) => decrypt(...args) }));
vi.mock("../index", () => ({
  getAiProvider: (...args: unknown[]) => getAiProvider(...args),
  ClaudeProvider: class ClaudeProvider {
    readonly id = "claude";
    constructor(public options: unknown) {}
  },
  GeminiProvider: class GeminiProvider {
    readonly id = "gemini";
    constructor(public options: unknown) {}
  },
  OpenAiProvider: class OpenAiProvider {
    readonly id = "openai";
    constructor(public options: unknown) {}
  },
}));

const ORIGINAL_QUOTA_DEFAULT = process.env.AI_SHARED_QUOTA_DEFAULT;

describe("resolveAiProviderForUser", () => {
  beforeEach(() => {
    userFindUnique.mockReset();
    aiUsageUpsert.mockReset();
    aiUsageUpdate.mockReset();
    decrypt.mockReset();
    getAiProvider.mockReset();
    process.env.AI_SHARED_QUOTA_DEFAULT = "20";
  });

  it("BYOK path: builds the matching provider class from the decrypted key and never touches AiUsage", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: "packed-ciphertext", aiKeyProvider: "claude" });
    decrypt.mockReturnValueOnce("sk-real-user-key");

    const { resolveAiProviderForUser } = await import("../user-provider");
    const result = await resolveAiProviderForUser("user-1");

    expect(decrypt).toHaveBeenCalledWith("packed-ciphertext");
    expect(result.usedSharedKey).toBe(false);
    expect(result.provider.id).toBe("claude");
    expect(aiUsageUpsert).not.toHaveBeenCalled();
    expect(getAiProvider).not.toHaveBeenCalled();
  });

  it("BYOK path: builds a GeminiProvider when aiKeyProvider is 'gemini'", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: "packed", aiKeyProvider: "gemini" });
    decrypt.mockReturnValueOnce("sk-gemini-key");

    const { resolveAiProviderForUser } = await import("../user-provider");
    const result = await resolveAiProviderForUser("user-1");

    expect(result.provider.id).toBe("gemini");
  });

  it("shared-key path, under quota: reads/lazy-creates AiUsage and returns getAiProvider() with usedSharedKey=true", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: null, aiKeyProvider: null });
    aiUsageUpsert.mockResolvedValueOnce({ userId: "user-1", usedCount: 3, quota: 20 });
    getAiProvider.mockReturnValueOnce({ id: "claude" });

    const { resolveAiProviderForUser } = await import("../user-provider");
    const result = await resolveAiProviderForUser("user-1");

    expect(aiUsageUpsert).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      update: {},
      create: { userId: "user-1", usedCount: 0, quota: 20 },
    });
    expect(result.usedSharedKey).toBe(true);
    expect(result.provider.id).toBe("claude");
  });

  it("shared-key path, over quota: throws AiQuotaExceededError and never calls getAiProvider()", async () => {
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: null, aiKeyProvider: null });
    aiUsageUpsert.mockResolvedValueOnce({ userId: "user-1", usedCount: 20, quota: 20 });

    const { resolveAiProviderForUser, AiQuotaExceededError } = await import("../user-provider");
    await expect(resolveAiProviderForUser("user-1")).rejects.toBeInstanceOf(AiQuotaExceededError);
    expect(getAiProvider).not.toHaveBeenCalled();
  });

  it("uses AI_SHARED_QUOTA_DEFAULT env for a newly-created AiUsage row", async () => {
    process.env.AI_SHARED_QUOTA_DEFAULT = "5";
    userFindUnique.mockResolvedValueOnce({ aiKeyEncrypted: null, aiKeyProvider: null });
    aiUsageUpsert.mockResolvedValueOnce({ userId: "user-1", usedCount: 0, quota: 5 });
    getAiProvider.mockReturnValueOnce({ id: "claude" });

    const { resolveAiProviderForUser } = await import("../user-provider");
    await resolveAiProviderForUser("user-1");

    expect(aiUsageUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ create: { userId: "user-1", usedCount: 0, quota: 5 } })
    );
    process.env.AI_SHARED_QUOTA_DEFAULT = ORIGINAL_QUOTA_DEFAULT;
  });
});

describe("incrementAiUsage", () => {
  beforeEach(() => {
    aiUsageUpdate.mockReset();
  });

  it("atomically increments usedCount for the given user", async () => {
    const { incrementAiUsage } = await import("../user-provider");
    await incrementAiUsage("user-1");
    expect(aiUsageUpdate).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      data: { usedCount: { increment: 1 } },
    });
  });
});
