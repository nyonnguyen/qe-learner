import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Planet } from "@/schemas/content";

// ---------------------------------------------------------------------------
// In-memory fake Prisma client — just enough of the surface
// `src/app/api/dlc/activity-run/route.ts` touches (activityRun,
// moduleProgress, user + `$transaction`/`$executeRaw`). Deliberately smaller
// than the fake used by `src/app/api/progress/__tests__/activity-run.test.ts`
// — no `userBadge`/`checkpointResult` tables, because the DLC route never
// touches badges or checkpoints (docs/DESIGN.md §46.3/§46.4).
// ---------------------------------------------------------------------------

interface FakeActivityRun {
  userId: string;
  moduleId: string;
  activityId: string;
  attempt: number;
  score: number;
  passed: boolean;
  payload: unknown;
  feedback?: unknown;
}
interface FakeModuleProgress {
  userId: string;
  moduleId: string;
  status: string;
  xpEarned: number;
  startedAt: Date | null;
  completedAt: Date | null;
}
interface FakeUser {
  id: string;
  xp: number;
}

interface FakeDbClient {
  activityRun: {
    findMany: (args: { where: { userId: string; moduleId: string; activityId?: string } }) => Promise<FakeActivityRun[]>;
    create: (args: { data: FakeActivityRun }) => Promise<FakeActivityRun>;
  };
  moduleProgress: {
    upsert: (args: {
      where: { userId_moduleId: { userId: string; moduleId: string } };
      create: FakeModuleProgress;
      update: Partial<Omit<FakeModuleProgress, "xpEarned">> & { xpEarned?: { increment: number } };
    }) => Promise<FakeModuleProgress>;
  };
  user: {
    update: (args: { where: { id: string }; data: { xp: { increment: number } } }) => Promise<FakeUser>;
    findUniqueOrThrow: (args: { where: { id: string } }) => Promise<FakeUser>;
  };
  $executeRaw: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<number>;
  $transaction: <T>(callback: (tx: FakeDbClient) => Promise<T>) => Promise<T>;
}

function createFakeDb() {
  const state = {
    activityRuns: [] as FakeActivityRun[],
    moduleProgress: [] as FakeModuleProgress[],
    users: new Map<string, FakeUser>([["user-1", { id: "user-1", xp: 0 }]]),
  };

  const client: FakeDbClient = {
    activityRun: {
      findMany: async ({ where }: { where: { userId: string; moduleId: string; activityId?: string } }) =>
        state.activityRuns.filter(
          (r) =>
            r.userId === where.userId &&
            r.moduleId === where.moduleId &&
            (where.activityId === undefined || r.activityId === where.activityId)
        ),
      create: async ({ data }: { data: FakeActivityRun }) => {
        state.activityRuns.push({ ...data });
        return data;
      },
    },
    moduleProgress: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { userId_moduleId: { userId: string; moduleId: string } };
        create: FakeModuleProgress;
        update: Partial<Omit<FakeModuleProgress, "xpEarned">> & { xpEarned?: { increment: number } };
      }) => {
        const existing = state.moduleProgress.find(
          (p) => p.userId === where.userId_moduleId.userId && p.moduleId === where.userId_moduleId.moduleId
        );
        if (!existing) {
          state.moduleProgress.push({ ...create });
          return create;
        }
        if (update.status !== undefined) existing.status = update.status;
        if (update.completedAt !== undefined) existing.completedAt = update.completedAt as Date;
        if (update.xpEarned && typeof update.xpEarned === "object" && "increment" in update.xpEarned) {
          existing.xpEarned += update.xpEarned.increment;
        }
        return existing;
      },
    },
    user: {
      update: async ({ where, data }: { where: { id: string }; data: { xp: { increment: number } } }) => {
        const user = state.users.get(where.id);
        if (!user) throw new Error("user not found");
        user.xp += data.xp.increment;
        return user;
      },
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => {
        const user = state.users.get(where.id);
        if (!user) throw new Error("user not found");
        return user;
      },
    },
    $executeRaw: async () => 0,
    $transaction: async <T>(callback: (tx: FakeDbClient) => Promise<T>) => callback(client),
  };

  return { client, state };
}

const fixturePlanets: Planet[] = [
  {
    id: "dlc-1",
    slug: "dlc-1",
    order: 1,
    title: "[fixture] DLC 1",
    subtitle: "[fixture] subtitle",
    theme: "dlc",
    levels: [
      {
        id: "dlc-1-banking",
        order: 1,
        title: "[fixture] Banking",
        objective: "[fixture] objective",
        modules: [
          {
            id: "dlc1-banking-1",
            order: 1,
            title: "[fixture] Banking module 1 (single activity)",
            track: "both",
            objective: ["[fixture] objective"],
            theory: { source: "inline", value: "[fixture] theory" },
            xp: 30,
            activities: [
              {
                id: "dlc1-banking-1-a1",
                type: "reading",
                title: "[fixture] Reading",
                xp: 30,
                prompt: "[fixture]",
                grading: { mode: "rule", passingScore: 70 },
                body: { source: "inline", value: "[fixture] body" },
              },
            ],
          },
          {
            id: "dlc1-banking-2",
            order: 2,
            title: "[fixture] Banking module 2 (two activities)",
            track: "both",
            objective: ["[fixture] objective"],
            theory: { source: "inline", value: "[fixture] theory" },
            xp: 40,
            activities: [
              {
                id: "dlc1-banking-2-a1",
                type: "reading",
                title: "[fixture] Reading 1",
                xp: 20,
                prompt: "[fixture]",
                grading: { mode: "rule", passingScore: 70 },
                body: { source: "inline", value: "[fixture] body" },
              },
              {
                id: "dlc1-banking-2-a2",
                type: "reading",
                title: "[fixture] Reading 2",
                xp: 20,
                prompt: "[fixture]",
                grading: { mode: "rule", passingScore: 70 },
                body: { source: "inline", value: "[fixture] body" },
              },
            ],
          },
        ],
      },
    ],
  },
];

const auth = vi.fn();
let fakeDb = createFakeDb();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  get prisma() {
    return fakeDb.client;
  },
}));
vi.mock("@/lib/content", async () => {
  const actual = await vi.importActual<typeof import("@/lib/content")>("@/lib/content");
  return { ...actual, getDlcGraph: () => fixturePlanets };
});

function postRequest(body: unknown) {
  return new Request("http://localhost/api/dlc/activity-run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/dlc/activity-run", () => {
  beforeEach(() => {
    auth.mockReset();
    fakeDb = createFakeDb();
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "dlc1-banking-1", activityId: "dlc1-banking-1-a1", score: 100, passed: true })
    );
    expect(response.status).toBe(401);
    expect(fakeDb.state.activityRuns).toHaveLength(0);
  });

  it("rejects an invalid body with 400", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(postRequest({ moduleId: "dlc1-banking-1" }));
    expect(response.status).toBe(400);
  });

  it("rejects an unknown moduleId with 404", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(postRequest({ moduleId: "does-not-exist", activityId: "a1", score: 100, passed: true }));
    expect(response.status).toBe(404);
  });

  it("rejects an unknown activityId with 404", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "dlc1-banking-1", activityId: "does-not-exist", score: 100, passed: true })
    );
    expect(response.status).toBe(404);
  });

  // Core assertion for §46.3: a DLC module completing on its FIRST (and only)
  // activity awards EXACTLY the activity's XP — no +100 module-completion
  // bonus (the core route would award 30 + 100 = 130 for this exact shape;
  // see src/app/api/progress/__tests__/activity-run.test.ts). No badges
  // either.
  it("first-time pass on a single-activity module: awards ONLY the activity XP (no +100 module bonus), no badges, module COMPLETED", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "dlc1-banking-1", activityId: "dlc1-banking-1-a1", score: 100, passed: true })
    );
    expect(response.status).toBe(200);
    const body = await response.json();

    expect(body.xpAwarded).toBe(30);
    expect(body.xp).toBe(30);
    expect(body.moduleStatus["dlc1-banking-1"]).toBe("COMPLETED");
    expect(body.badges).toEqual([]);
    expect(body.newlyEarnedBadges).toEqual([]);
    expect(fakeDb.state.moduleProgress.find((p) => p.moduleId === "dlc1-banking-1")?.status).toBe("COMPLETED");
  });

  it("a module with only SOME activities passed is exposed as AVAILABLE (not IN_PROGRESS, not LOCKED) until every activity has passed", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const first = await POST(
      postRequest({ moduleId: "dlc1-banking-2", activityId: "dlc1-banking-2-a1", score: 100, passed: true })
    );
    const firstBody = await first.json();
    expect(firstBody.xpAwarded).toBe(20);
    expect(firstBody.xp).toBe(20);
    expect(firstBody.moduleStatus["dlc1-banking-2"]).toBe("AVAILABLE");

    const second = await POST(
      postRequest({ moduleId: "dlc1-banking-2", activityId: "dlc1-banking-2-a2", score: 100, passed: true })
    );
    const secondBody = await second.json();
    // 20 (2nd activity) only — total user xp is 20 + 20 = 40, still NOT +100.
    expect(secondBody.xpAwarded).toBe(20);
    expect(secondBody.xp).toBe(40);
    expect(secondBody.moduleStatus["dlc1-banking-2"]).toBe("COMPLETED");
  });

  it("idempotency: retrying an already-passed activity does not re-award XP", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    await POST(postRequest({ moduleId: "dlc1-banking-1", activityId: "dlc1-banking-1-a1", score: 100, passed: true }));
    const retry = await POST(
      postRequest({ moduleId: "dlc1-banking-1", activityId: "dlc1-banking-1-a1", score: 100, passed: true })
    );
    const retryBody = await retry.json();

    expect(retryBody.xpAwarded).toBe(0);
    expect(retryBody.xp).toBe(30);
    expect(fakeDb.state.activityRuns).toHaveLength(2);
  });

  it("a failed attempt awards no XP and does not complete the module", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "dlc1-banking-1", activityId: "dlc1-banking-1-a1", score: 40, passed: false })
    );
    const body = await response.json();

    expect(body.xpAwarded).toBe(0);
    expect(body.xp).toBe(0);
    expect(body.moduleStatus["dlc1-banking-1"]).toBe("AVAILABLE");
  });

  // §46.1/§46.4: DLC has no gate/checkpoint/sequencing — proves a user can
  // write directly to the SECOND module without ever touching the first one.
  it("allows writing directly to a module without completing any other module first (no gate/sequencing)", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "dlc1-banking-2", activityId: "dlc1-banking-2-a1", score: 100, passed: true })
    );
    expect(response.status).toBe(200);
    expect(fakeDb.state.moduleProgress.find((p) => p.moduleId === "dlc1-banking-1")).toBeUndefined();
  });
});
