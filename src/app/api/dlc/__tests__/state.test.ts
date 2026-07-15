import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Planet } from "@/schemas/content";

// Mirrors the mocking style of `src/app/api/progress/__tests__/state.test.ts`
// — mock auth + prisma, but here also mock `getDlcGraph()` (via a real
// `vi.importActual` of the rest of `@/lib/content`, so `toClientSafeModule`
// stays the REAL implementation) with a small fixture graph, since the real
// `src/content/dlc/` directory has no content authored yet in this repo.
const fixturePlanets: Planet[] = [
  {
    id: "dlc-1",
    slug: "dlc-1",
    order: 1,
    title: "[fixture] DLC 1 — Ngành đặc thù",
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
            title: "[fixture] Banking module 1",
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
        ],
      },
    ],
  },
];

const auth = vi.fn();
const moduleProgressFindMany = vi.fn();

vi.mock("@/lib/auth", () => ({ auth: (...args: unknown[]) => auth(...args) }));
vi.mock("@/lib/db", () => ({
  prisma: { moduleProgress: { findMany: (...args: unknown[]) => moduleProgressFindMany(...args) } },
}));
vi.mock("@/lib/content", async () => {
  const actual = await vi.importActual<typeof import("@/lib/content")>("@/lib/content");
  return { ...actual, getDlcGraph: () => fixturePlanets };
});
// `getRequestLocale()` (docs/DESIGN.md §51.4) calls the real `next/headers`
// `cookies()`, which throws "called outside a request scope" when a route
// handler is invoked directly like this (not via Next's real request
// pipeline) — mock it to the "no cookie set" shape, same as production would
// see for a request with no `qe-locale` cookie (falls back to "vi").
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
}));

describe("GET /api/dlc/state", () => {
  beforeEach(() => {
    auth.mockReset();
    moduleProgressFindMany.mockReset();
  });

  it("rejects unauthenticated requests with 401 and never touches the DB", async () => {
    auth.mockResolvedValueOnce(null);
    const { GET } = await import("../state/route");

    const response = await GET();
    expect(response.status).toBe(401);
    expect(moduleProgressFindMany).not.toHaveBeenCalled();
  });

  it("exposes every DLC module as AVAILABLE for a fresh user with no progress", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    moduleProgressFindMany.mockResolvedValueOnce([]);
    const { GET } = await import("../state/route");

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();

    expect(body.moduleStatus["dlc1-banking-1"]).toBe("AVAILABLE");
    expect(body.planets).toHaveLength(1);
    expect(body.planets[0].levels[0].modules[0].id).toBe("dlc1-banking-1");
  });

  it("exposes a module as COMPLETED once its ModuleProgress row says so", async () => {
    auth.mockResolvedValueOnce({ user: { id: "user-1" } });
    moduleProgressFindMany.mockResolvedValueOnce([
      { userId: "user-1", moduleId: "dlc1-banking-1", status: "COMPLETED" },
    ]);
    const { GET } = await import("../state/route");

    const response = await GET();
    const body = await response.json();
    expect(body.moduleStatus["dlc1-banking-1"]).toBe("COMPLETED");
  });
});
