import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.fn();
const aiExtensionCodeFindMany = vi.fn();
const aiExtensionCodeCreate = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: {
    aiExtensionCode: {
      findMany: (...args: unknown[]) => aiExtensionCodeFindMany(...args),
      create: (...args: unknown[]) => aiExtensionCodeCreate(...args),
    },
  },
}));

const ORIGINAL_ADMIN_EMAILS = process.env.ADMIN_EMAILS;

function makeRequest(body?: unknown) {
  return new Request("http://localhost/api/admin/ai-codes", {
    method: "POST",
    ...(body !== undefined
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
      : {}),
  });
}

describe("/api/admin/ai-codes", () => {
  beforeEach(() => {
    auth.mockReset();
    aiExtensionCodeFindMany.mockReset();
    aiExtensionCodeCreate.mockReset();
    process.env.ADMIN_EMAILS = "admin@example.com";
  });

  describe("GET", () => {
    it("rejects unauthenticated requests with 401", async () => {
      auth.mockResolvedValueOnce(null);
      const { GET } = await import("../route");
      const response = await GET();
      expect(response.status).toBe(401);
    });

    it("rejects a signed-in non-admin with 403", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "not-admin@example.com" } });
      const { GET } = await import("../route");
      const response = await GET();
      expect(response.status).toBe(403);
      expect(aiExtensionCodeFindMany).not.toHaveBeenCalled();
    });

    it("returns the full code list for an admin", async () => {
      auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
      aiExtensionCodeFindMany.mockResolvedValueOnce([
        { code: "ABC", grantsCalls: 10, createdByUserId: "admin-1", createdAt: new Date(), expiresAt: new Date(), redeemedByUserId: null, redeemedAt: null },
      ]);

      const { GET } = await import("../route");
      const response = await GET();
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(body.codes).toHaveLength(1);
    });
  });

  describe("POST", () => {
    it("rejects unauthenticated requests with 401 and creates nothing", async () => {
      auth.mockResolvedValueOnce(null);
      const { POST } = await import("../route");
      const response = await POST(makeRequest({ grantsCalls: 10, expiresInDays: 7 }));
      expect(response.status).toBe(401);
      expect(aiExtensionCodeCreate).not.toHaveBeenCalled();
    });

    it("rejects a signed-in non-admin with 403 and creates nothing", async () => {
      auth.mockResolvedValueOnce({ user: { id: "u1", email: "not-admin@example.com" } });
      const { POST } = await import("../route");
      const response = await POST(makeRequest({ grantsCalls: 10, expiresInDays: 7 }));
      expect(response.status).toBe(403);
      expect(aiExtensionCodeCreate).not.toHaveBeenCalled();
    });

    it("rejects an invalid body (negative grantsCalls) with 400", async () => {
      auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "admin@example.com" } });
      const { POST } = await import("../route");
      const response = await POST(makeRequest({ grantsCalls: -5, expiresInDays: 7 }));
      expect(response.status).toBe(400);
      expect(aiExtensionCodeCreate).not.toHaveBeenCalled();
    });

    it("creates a code with a random, non-guessable value and returns it once (admin case-insensitive match)", async () => {
      auth.mockResolvedValueOnce({ user: { id: "admin-1", email: "Admin@Example.com" } });
      aiExtensionCodeCreate.mockImplementationOnce(async ({ data }: { data: Record<string, unknown> }) => ({
        ...data,
        createdAt: new Date("2026-07-11T00:00:00Z"),
      }));

      const { POST } = await import("../route");
      const response = await POST(makeRequest({ grantsCalls: 25, expiresInDays: 30 }));
      const body = await response.json();

      expect(response.status).toBe(200);
      expect(typeof body.code).toBe("string");
      expect(body.code.length).toBeGreaterThanOrEqual(10);
      expect(body.grantsCalls).toBe(25);

      const [createArgs] = aiExtensionCodeCreate.mock.calls[0];
      expect(createArgs.data.createdByUserId).toBe("admin-1");
      expect(createArgs.data.grantsCalls).toBe(25);
      expect(createArgs.data.expiresAt).toBeInstanceOf(Date);
    });
  });
});

afterAll(() => {
  process.env.ADMIN_EMAILS = ORIGINAL_ADMIN_EMAILS;
});
