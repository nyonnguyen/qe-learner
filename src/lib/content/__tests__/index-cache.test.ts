import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Spies on the real (`node:fs`-backed) loader functions so we can assert the
// in-memory cache added in `../index` (docs/DESIGN.md §55.2) actually
// prevents them from re-running on every call — without touching a real
// filesystem (`loader.test.ts` already covers the loader itself directly).
const loadContentGraphFromDir = vi.fn();
const loadBadgeDefinitionsFromFile = vi.fn();
const loadCheckpointQuizFromFile = vi.fn();

vi.mock("../loader", () => ({
  loadContentGraphFromDir: (...args: unknown[]) => loadContentGraphFromDir(...args),
  loadBadgeDefinitionsFromFile: (...args: unknown[]) => loadBadgeDefinitionsFromFile(...args),
  loadCheckpointQuizFromFile: (...args: unknown[]) => loadCheckpointQuizFromFile(...args),
}));

const ORIGINAL_CONTENT_SOURCE = process.env.CONTENT_SOURCE;

describe("content loader in-memory cache (docs/DESIGN.md §55.2)", () => {
  beforeEach(() => {
    // `vitest.setup.ts` globally pins `CONTENT_SOURCE=fixture` for the whole
    // test suite (existing tests hardcode fixture ids), and that branch is
    // deliberately NOT cached — unset it here so each test below exercises
    // the "real content" branch that IS cached.
    delete process.env.CONTENT_SOURCE;
    vi.resetModules();
    loadContentGraphFromDir.mockReset();
    loadBadgeDefinitionsFromFile.mockReset();
    loadCheckpointQuizFromFile.mockReset();
  });

  afterEach(() => {
    process.env.CONTENT_SOURCE = ORIGINAL_CONTENT_SOURCE;
  });

  it("getContentGraph only calls loadContentGraphFromDir once across repeated calls with the same locale", async () => {
    loadContentGraphFromDir.mockReturnValue([{ id: "p1" }]);
    const { getContentGraph } = await import("../index");

    getContentGraph("vi");
    getContentGraph("vi");
    getContentGraph("vi");

    expect(loadContentGraphFromDir).toHaveBeenCalledTimes(1);
  });

  it("getContentGraph caches separately per locale", async () => {
    loadContentGraphFromDir.mockReturnValue([{ id: "p1" }]);
    const { getContentGraph } = await import("../index");

    getContentGraph("vi");
    getContentGraph("en");
    getContentGraph("vi");
    getContentGraph("en");

    expect(loadContentGraphFromDir).toHaveBeenCalledTimes(2);
  });

  it("getBadgeDefinitions only calls loadBadgeDefinitionsFromFile once across repeated calls with the same locale", async () => {
    loadBadgeDefinitionsFromFile.mockReturnValue([{ id: "b1" }]);
    const { getBadgeDefinitions } = await import("../index");

    getBadgeDefinitions("vi");
    getBadgeDefinitions("vi");

    expect(loadBadgeDefinitionsFromFile).toHaveBeenCalledTimes(1);
  });

  it("getCheckpointQuiz caches per (checkpointId, locale) pair, not just per locale", async () => {
    loadCheckpointQuizFromFile.mockReturnValue({ id: "cp-1" });
    const { getCheckpointQuiz } = await import("../index");

    getCheckpointQuiz("cp-1", "vi");
    getCheckpointQuiz("cp-1", "vi");
    getCheckpointQuiz("cp-2", "vi");

    expect(loadCheckpointQuizFromFile).toHaveBeenCalledTimes(2);
  });

  it("does not touch the cache/real loader at all when CONTENT_SOURCE=fixture (existing fixture test seam stays untouched)", async () => {
    process.env.CONTENT_SOURCE = "fixture";
    const { getContentGraph } = await import("../index");

    getContentGraph("vi");
    getContentGraph("vi");

    expect(loadContentGraphFromDir).not.toHaveBeenCalled();
  });
});
