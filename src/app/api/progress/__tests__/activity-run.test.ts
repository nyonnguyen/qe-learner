import { beforeEach, describe, expect, it, vi } from "vitest";

// ---------------------------------------------------------------------------
// In-memory fake Prisma client — just enough of the surface
// `src/app/api/progress/activity-run/route.ts` touches (activityRun,
// moduleProgress, user, userBadge, checkpointResult + `$transaction`) to
// drive real end-to-end behavior (idempotent XP, module/level rollups,
// badges, unlock recompute) without a real DB. `$transaction` simply invokes
// the callback with the same fake client — no isolation needed for these
// tests, which only ever run one "request" at a time.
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
  track: string | null;
}
interface FakeUserBadge {
  userId: string;
  badgeId: string;
}
interface FakeCheckpointResult {
  userId: string;
  checkpointId: string;
  passed: boolean;
}

interface FakeDbClient {
  activityRun: {
    findMany: (args: { where: { userId: string; moduleId: string; activityId?: string } }) => Promise<FakeActivityRun[]>;
    create: (args: { data: FakeActivityRun }) => Promise<FakeActivityRun>;
  };
  moduleProgress: {
    findUnique: (args: {
      where: { userId_moduleId: { userId: string; moduleId: string } };
    }) => Promise<FakeModuleProgress | null>;
    findMany: (args: { where: { userId: string; moduleId?: { in: string[] } } }) => Promise<FakeModuleProgress[]>;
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
  userBadge: {
    findMany: (args: { where: { userId: string } }) => Promise<FakeUserBadge[]>;
    create: (args: { data: FakeUserBadge }) => Promise<FakeUserBadge>;
  };
  checkpointResult: {
    findMany: (args: { where: { userId: string } }) => Promise<FakeCheckpointResult[]>;
  };
  // Real Prisma's tagged-template `$executeRaw` is how the route takes a
  // Postgres advisory xact lock (see route.ts) — not meaningful against this
  // in-memory fake (no real concurrent transactions here), so it's a no-op
  // that just needs to exist and accept the tagged-template call shape.
  $executeRaw: (strings: TemplateStringsArray, ...values: unknown[]) => Promise<number>;
  $transaction: <T>(callback: (tx: FakeDbClient) => Promise<T>) => Promise<T>;
}

function createFakeDb() {
  const state = {
    activityRuns: [] as FakeActivityRun[],
    moduleProgress: [] as FakeModuleProgress[],
    users: new Map<string, FakeUser>([["user-1", { id: "user-1", xp: 0, track: "A" }]]),
    userBadges: [] as FakeUserBadge[],
    checkpointResults: [] as FakeCheckpointResult[],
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
      findUnique: async ({ where }: { where: { userId_moduleId: { userId: string; moduleId: string } } }) =>
        state.moduleProgress.find(
          (p) => p.userId === where.userId_moduleId.userId && p.moduleId === where.userId_moduleId.moduleId
        ) ?? null,
      findMany: async ({ where }: { where: { userId: string; moduleId?: { in: string[] } } }) =>
        state.moduleProgress.filter(
          (p) => p.userId === where.userId && (!where.moduleId || where.moduleId.in.includes(p.moduleId))
        ),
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
    userBadge: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        state.userBadges.filter((b) => b.userId === where.userId),
      create: async ({ data }: { data: FakeUserBadge }) => {
        state.userBadges.push({ ...data });
        return data;
      },
    },
    checkpointResult: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        state.checkpointResults.filter((c) => c.userId === where.userId),
    },
    $executeRaw: async () => 0,
    $transaction: async <T>(callback: (tx: FakeDbClient) => Promise<T>) => callback(client),
  };

  return { client, state };
}

const auth = vi.fn();
let fakeDb = createFakeDb();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  get prisma() {
    return fakeDb.client;
  },
}));

function postRequest(body: unknown) {
  return new Request("http://localhost/api/progress/activity-run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/progress/activity-run", () => {
  beforeEach(() => {
    auth.mockReset();
    fakeDb = createFakeDb();
  });

  it("rejects unauthenticated requests with 401", async () => {
    auth.mockResolvedValueOnce(null);
    const { POST } = await import("../activity-run/route");

    const response = await POST(postRequest({ moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", score: 100, passed: true }));
    expect(response.status).toBe(401);
    expect(fakeDb.state.activityRuns).toHaveLength(0);
  });

  it("rejects an invalid body with 400", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(postRequest({ moduleId: "fxa-1-1" })); // missing required fields
    expect(response.status).toBe(400);
  });

  // Regression test for docs/lessons/LESSONS-LEARNED.md 2026-07-05 "checkpoint
  // gate bypass on write path": QA proved a fresh user could POST directly at
  // `fxa-1-2` (checkpoint-gated, LOCKED with zero progress/checkpoint rows —
  // see src/content/__fixtures__/dev-content-graph.ts) and get a 200 that
  // awarded XP and flipped the module to COMPLETED. The route must recompute
  // `computeUnlockState` server-side and reject writes to a non-writable
  // module — this test POSTs straight at the locked module itself (not just
  // reading its reported status), per the rule the lesson calls out.
  it("rejects a direct POST at a checkpoint-gated LOCKED module with 403, and persists nothing", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    // fxa-1-2 requires (a) fxa-1-1 COMPLETED and (b) checkpoint
    // "cp-fixture-foundation" passed — neither is true for this fresh user.
    const response = await POST(
      postRequest({ moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", score: 100, passed: true })
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBeTruthy();

    // No side effects at all — the whole point of the gate.
    expect(fakeDb.state.activityRuns).toHaveLength(0);
    expect(fakeDb.state.moduleProgress).toHaveLength(0);
    expect(fakeDb.state.users.get("user-1")?.xp).toBe(0);
  });

  it("still rejects fxa-1-2 even after fxa-1-1 is completed, as long as the checkpoint hasn't been passed", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    fakeDb.state.moduleProgress.push({
      userId: "user-1",
      moduleId: "fxa-1-1",
      status: "COMPLETED",
      xpEarned: 130,
      startedAt: new Date(),
      completedAt: new Date(),
    });
    // Deliberately no CheckpointResult row for "cp-fixture-foundation".
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", score: 100, passed: true })
    );

    expect(response.status).toBe(403);
    expect(fakeDb.state.activityRuns).toHaveLength(0);
  });

  it("allows the write once the checkpoint has actually been passed (sanity check the gate isn't overcorrecting)", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    fakeDb.state.moduleProgress.push({
      userId: "user-1",
      moduleId: "fxa-1-1",
      status: "COMPLETED",
      xpEarned: 130,
      startedAt: new Date(),
      completedAt: new Date(),
    });
    fakeDb.state.checkpointResults.push({ userId: "user-1", checkpointId: "cp-fixture-foundation", passed: true });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", score: 100, passed: true })
    );

    expect(response.status).toBe(200);
    expect(fakeDb.state.activityRuns).toHaveLength(1);
  });

  it("rejects an unknown moduleId with 404", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "does-not-exist", activityId: "a1", score: 100, passed: true })
    );
    expect(response.status).toBe(404);
  });

  it("first-time pass: awards activity XP + module-completion bonus (single-activity module), marks module COMPLETED, and keeps the checkpoint-gated next module LOCKED", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", score: 100, passed: true, payload: { answer: "c" } })
    );
    expect(response.status).toBe(200);
    const body = await response.json();

    // 30 (activity xp) + 100 (module completion bonus); level not complete yet.
    expect(body.xpAwarded).toBe(130);
    expect(body.xp).toBe(130);
    expect(body.moduleStatus["fxa-1-1"]).toBe("COMPLETED");
    expect(body.moduleStatus["fxa-1-2"]).toBe("LOCKED"); // checkpoint not passed

    expect(fakeDb.state.activityRuns).toHaveLength(1);
    expect(fakeDb.state.activityRuns[0].attempt).toBe(1);
    expect(fakeDb.state.moduleProgress.find((p) => p.moduleId === "fxa-1-1")?.status).toBe("COMPLETED");
  });

  it("idempotency proof through the real route: retrying an already-passed activity does not re-award XP or re-apply the module-completion bonus", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const first = await POST(
      postRequest({ moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", score: 100, passed: true })
    );
    const firstBody = await first.json();
    expect(firstBody.xp).toBe(130);

    const second = await POST(
      postRequest({ moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", score: 100, passed: true })
    );
    const secondBody = await second.json();

    // No additional XP awarded on retry-after-pass.
    expect(secondBody.xpAwarded).toBe(0);
    expect(secondBody.xp).toBe(130);
    // But the retry attempt is still tracked (unlimited retries per §6.1).
    expect(fakeDb.state.activityRuns).toHaveLength(2);
    expect(fakeDb.state.activityRuns[1].attempt).toBe(2);
  });

  it("a failed attempt awards no XP and does not complete the module", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    const { POST } = await import("../activity-run/route");

    const response = await POST(
      postRequest({ moduleId: "fxa-1-1", activityId: "fxa-1-1-q1", score: 40, passed: false })
    );
    const body = await response.json();

    expect(body.xpAwarded).toBe(0);
    expect(body.xp).toBe(0);
    expect(body.moduleStatus["fxa-1-1"]).toBe("IN_PROGRESS");
  });

  it("awards the level-completion bonus + level badge once the last module of a level completes", async () => {
    auth.mockResolvedValue({ user: { id: "user-1" } });
    fakeDb.state.checkpointResults.push({ userId: "user-1", checkpointId: "cp-fixture-foundation", passed: true });
    // Pre-seed both level-1 modules as already completed except the very
    // last activity of fxa-1-2, which we submit here to trigger level
    // completion in the same request.
    fakeDb.state.moduleProgress.push({
      userId: "user-1",
      moduleId: "fxa-1-1",
      status: "COMPLETED",
      xpEarned: 130,
      startedAt: new Date(),
      completedAt: new Date(),
    });
    fakeDb.state.activityRuns.push({
      userId: "user-1",
      moduleId: "fxa-1-1",
      activityId: "fxa-1-1-q1",
      attempt: 1,
      score: 100,
      passed: true,
      payload: {},
    });

    const { POST } = await import("../activity-run/route");
    const response = await POST(
      postRequest({ moduleId: "fxa-1-2", activityId: "fxa-1-2-q1", score: 100, passed: true })
    );
    const body = await response.json();

    // 30 (activity) + 100 (module fxa-1-2 completion) + 1000 (level fx-alpha-l1 completion).
    expect(body.xpAwarded).toBe(1130);
    expect(body.moduleStatus["fxa-2-1"]).toBe("AVAILABLE"); // level 2 now open
  });
});
