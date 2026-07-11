import { beforeEach, describe, expect, it, vi } from "vitest";

// In-memory fake Prisma (mirrors the pattern in
// src/app/api/progress/__tests__/activity-run.test.ts) — just enough surface
// (`aiExtensionCode`, `aiUsage`, `$transaction`) to drive real
// check-then-atomically-claim behavior, including the "someone else redeemed
// it first" race case, without a real DB.
interface FakeCode {
  code: string;
  grantsCalls: number;
  createdByUserId: string;
  expiresAt: Date;
  redeemedByUserId: string | null;
  redeemedAt: Date | null;
}
interface FakeUsage {
  userId: string;
  usedCount: number;
  quota: number;
}

function makeFakeDb() {
  const codes = new Map<string, FakeCode>();
  const usages = new Map<string, FakeUsage>();

  const findUnique = vi.fn(async ({ where }: { where: { code: string } }) => codes.get(where.code) ?? null);
  const updateMany = vi.fn(
    async ({
      where,
      data,
    }: {
      where: { code: string; redeemedByUserId: null };
      data: { redeemedByUserId: string; redeemedAt: Date };
    }) => {
      const existing = codes.get(where.code);
      if (!existing || existing.redeemedByUserId !== null) {
        return { count: 0 };
      }
      codes.set(where.code, { ...existing, redeemedByUserId: data.redeemedByUserId, redeemedAt: data.redeemedAt });
      return { count: 1 };
    }
  );
  const upsert = vi.fn(
    async ({
      where,
      update,
      create,
    }: {
      where: { userId: string };
      update: { quota: { increment: number } };
      create: FakeUsage;
    }) => {
      const existing = usages.get(where.userId);
      if (existing) {
        const next = { ...existing, quota: existing.quota + update.quota.increment };
        usages.set(where.userId, next);
        return next;
      }
      usages.set(where.userId, create);
      return create;
    }
  );

  // `dbShape` is fully resolved BEFORE `$transaction` references `typeof
  // dbShape` below — this sidesteps TS's "referenced in its own initializer"
  // error a single self-referential object literal (`db.$transaction = (tx:
  // typeof db) => ...`) would otherwise hit, while still keeping each
  // method's real `Mock` type (so `.mockImplementationOnce`/
  // `.not.toHaveBeenCalled()` work on them in tests below).
  const dbShape = {
    aiExtensionCode: { findUnique, updateMany },
    aiUsage: { upsert },
  };
  const $transaction = vi.fn(async (callback: (tx: typeof dbShape) => Promise<unknown>) => callback(dbShape));
  const db = { ...dbShape, $transaction };

  return { db, codes, usages };
}

let fake = makeFakeDb();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => authMock(...args) }));
vi.mock("@/lib/db", () => ({ prisma: fakeDbProxy }));

const authMock = vi.fn();
// Proxy so the mocked module always reads whatever `fake.db` currently is,
// even though `vi.mock` factories run before `fake` is (re)assigned in tests.
const fakeDbProxy = new Proxy(
  {},
  {
    get(_target, prop) {
      return (fake.db as unknown as Record<string, unknown>)[prop as string];
    },
  }
);

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/ai-usage/redeem", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/ai-usage/redeem", () => {
  beforeEach(() => {
    fake = makeFakeDb();
    authMock.mockReset();
  });

  it("rejects unauthenticated requests with 401", async () => {
    authMock.mockResolvedValueOnce(null);
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "ABC123" }));
    expect(response.status).toBe(401);
  });

  it("returns 404 when the code doesn't exist", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "does-not-exist" }));
    expect(response.status).toBe(404);
  });

  it("returns 400 when the code has already been redeemed", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    fake.codes.set("USED1", {
      code: "USED1",
      grantsCalls: 10,
      createdByUserId: "admin-1",
      expiresAt: new Date(Date.now() + 86_400_000),
      redeemedByUserId: "someone-else",
      redeemedAt: new Date(),
    });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "USED1" }));
    expect(response.status).toBe(400);
  });

  it("returns 400 when the code is expired", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    fake.codes.set("EXPIRED1", {
      code: "EXPIRED1",
      grantsCalls: 10,
      createdByUserId: "admin-1",
      expiresAt: new Date(Date.now() - 1000),
      redeemedByUserId: null,
      redeemedAt: null,
    });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "EXPIRED1" }));
    expect(response.status).toBe(400);
  });

  it("redeems a valid code: marks it redeemed and adds grantsCalls to a NEW AiUsage row", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    fake.codes.set("VALID1", {
      code: "VALID1",
      grantsCalls: 15,
      createdByUserId: "admin-1",
      expiresAt: new Date(Date.now() + 86_400_000),
      redeemedByUserId: null,
      redeemedAt: null,
    });

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "VALID1" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ redeemed: true, grantsCalls: 15 });
    expect(fake.codes.get("VALID1")?.redeemedByUserId).toBe("u1");
    expect(fake.usages.get("u1")).toEqual({ userId: "u1", usedCount: 0, quota: 15 });
  });

  it("redeems a valid code: adds grantsCalls to an EXISTING AiUsage row's quota (not overwritten)", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    fake.usages.set("u1", { userId: "u1", usedCount: 18, quota: 20 });
    fake.codes.set("VALID2", {
      code: "VALID2",
      grantsCalls: 10,
      createdByUserId: "admin-1",
      expiresAt: new Date(Date.now() + 86_400_000),
      redeemedByUserId: null,
      redeemedAt: null,
    });

    const { POST } = await import("../route");
    await POST(makeRequest({ code: "VALID2" }));

    expect(fake.usages.get("u1")).toEqual({ userId: "u1", usedCount: 18, quota: 30 });
  });

  it("returns 409 (not a silent double-grant) when the code was redeemed by someone else inside the transaction race window", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    fake.codes.set("RACE1", {
      code: "RACE1",
      grantsCalls: 10,
      createdByUserId: "admin-1",
      expiresAt: new Date(Date.now() + 86_400_000),
      redeemedByUserId: null,
      redeemedAt: null,
    });
    // Simulate another request winning the race right between our
    // pre-transaction `findUnique` check and the transaction's conditional
    // `updateMany` — the updateMany's WHERE (`redeemedByUserId: null`) must
    // no longer match, so it affects 0 rows.
    fake.db.aiExtensionCode.updateMany.mockImplementationOnce(async () => ({ count: 0 }));

    const { POST } = await import("../route");
    const response = await POST(makeRequest({ code: "RACE1" }));

    expect(response.status).toBe(409);
    expect(fake.db.aiUsage.upsert).not.toHaveBeenCalled();
  });
});
